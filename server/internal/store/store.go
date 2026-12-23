// Package store keeps the on-disk format of OpenMuse's original SQLite store.
package store

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"time"

	"github.com/google/uuid"
	_ "modernc.org/sqlite"
)

const schema = `
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS objects(
   id TEXT PRIMARY KEY, kind TEXT NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL
 );
 CREATE TABLE IF NOT EXISTS messages(
   id TEXT PRIMARY KEY, chat TEXT NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
   role TEXT NOT NULL, content TEXT NOT NULL, extra TEXT NOT NULL, created INTEGER NOT NULL
 );
 CREATE INDEX IF NOT EXISTS byChat ON messages(chat);
`

type DB struct {
	*sql.DB
	key cipher.AEAD
}
type Tx struct{ *sql.Tx }

// Object stores the variable JSON payload of an object or a message.
type Object map[string]any

func (o Object) Text(key string) string   { v, _ := o[key].(string); return v }
func (o Object) Flag(key string) bool     { v, _ := o[key].(bool); return v }
func (o Object) Nested(key string) Object { v, _ := o[key].(map[string]any); return v }
func (o Object) Millis(key string) int64 {
	switch v := o[key].(type) {
	case float64:
		return int64(v)
	case int64:
		return v
	}
	return 0
}

func Open(dir string) (*DB, error) {
	if err := os.MkdirAll(dir, 0700); err != nil {
		return nil, err
	}
	path := filepath.Join(dir, "openmuse.sqlite")
	keyPath := filepath.Join(dir, "key")
	key, err := os.ReadFile(keyPath)
	if errors.Is(err, os.ErrNotExist) {
		if _, statErr := os.Stat(path); !errors.Is(statErr, os.ErrNotExist) {
			return nil, errors.New("已有数据库缺少 key 文件，请从备份恢复")
		}
		key = make([]byte, 32)
		rand.Read(key)
		f, e := os.OpenFile(keyPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if e != nil {
			return nil, e
		}
		_, err = f.Write(key)
		if e = f.Close(); e != nil {
			return nil, e
		}
	}
	if err != nil {
		return nil, err
	}
	if len(key) != 32 {
		return nil, errors.New("本地密钥文件长度不正确")
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	// Wire format is base64(nonce || ciphertext || authentication tag).
	aead, err := cipher.NewGCMWithRandomNonce(block)
	if err != nil {
		return nil, err
	}
	file, err := os.OpenFile(path, os.O_CREATE|os.O_RDWR, 0600)
	if err != nil {
		return nil, err
	}
	if err = file.Close(); err != nil {
		return nil, err
	}
	db, err := sql.Open("sqlite", sqliteDSN(path))
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	if _, err = db.Exec(schema); err != nil {
		db.Close()
		return nil, err
	}
	return &DB{db, aead}, nil
}

func (d *DB) Encrypt(token string) string {
	if token == "" {
		return ""
	}
	return base64.StdEncoding.EncodeToString(d.key.Seal(nil, nil, []byte(token), nil))
}
func (d *DB) Decrypt(secret string) (string, error) {
	if secret == "" {
		return "", nil
	}
	b, err := base64.StdEncoding.DecodeString(secret)
	if err != nil {
		return "", err
	}
	data, err := d.key.Open(nil, nil, b, nil)
	return string(data), err
}

func (d *DB) Transaction(fn func(Tx) error) error {
	tx, err := d.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err = fn(Tx{tx}); err != nil {
		return err
	}
	return tx.Commit()
}

type scanner interface{ Scan(...any) error }

func readObject(row scanner) (Object, error) {
	var id, raw string
	var updated int64
	if err := row.Scan(&id, &raw, &updated); err != nil {
		return nil, err
	}
	obj := Object{}
	if err := json.Unmarshal([]byte(raw), &obj); err != nil {
		return nil, err
	}
	obj["id"] = id
	obj["updated"] = updated
	return obj, nil
}

func (t Tx) Get(kind, id string) (Object, error) {
	return readObject(t.QueryRow("SELECT id,data,updated FROM objects WHERE kind=? AND id=?", kind, id))
}

func (t Tx) List(kind string) ([]Object, error) {
	rows, err := t.Query("SELECT id,data,updated FROM objects WHERE kind=? ORDER BY updated DESC,rowid DESC", kind)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := []Object{}
	for rows.Next() {
		row, err := readObject(rows)
		if err != nil {
			return nil, err
		}
		result = append(result, row)
	}
	return result, rows.Err()
}

func (t Tx) Profile() (Object, error) {
	p, err := t.Get("profile", "user")
	if errors.Is(err, sql.ErrNoRows) {
		return Object{"id": "user", "name": "本地用户", "assistant": "OpenMuse", "instructions": "", "model": ""}, nil
	}
	return p, err
}

func (t Tx) Save(kind string, obj Object) (string, error) {
	id := obj.Text("id")
	if id == "" {
		id = uuid.NewString()
	}
	payload := Object{}
	for k, v := range obj {
		if k != "id" && k != "updated" {
			payload[k] = v
		}
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		return "", err
	}
	result, err := t.Exec(`INSERT INTO objects(id,kind,data,updated) VALUES(?,?,?,?) ON CONFLICT(id)
 DO UPDATE SET data=excluded.data,updated=excluded.updated WHERE kind=excluded.kind`, id, kind, string(raw), time.Now().UnixMilli())
	if err != nil {
		return "", err
	}
	if n, err := result.RowsAffected(); err != nil || n == 0 {
		return "", errors.New("写入对象失败")
	}
	return id, nil
}

func (t Tx) Log(title, chat string) error {
	if _, err := t.Save("activity", Object{"title": title, "chat": chat}); err != nil {
		return err
	}
	_, err := t.Exec(`DELETE FROM objects WHERE kind='activity' AND rowid NOT IN
 (SELECT rowid FROM objects WHERE kind='activity' ORDER BY rowid DESC LIMIT 200)`)
	return err
}

func (t Tx) History(chat string, limit int) ([]Object, error) {
	rows, err := t.Query("SELECT id,role,content,extra,created FROM messages WHERE chat=? ORDER BY rowid DESC LIMIT ?", chat, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	result := []Object{}
	for rows.Next() {
		var id, role, content, extra string
		var created int64
		if err = rows.Scan(&id, &role, &content, &extra, &created); err != nil {
			return nil, err
		}
		o := Object{}
		if err = json.Unmarshal([]byte(extra), &o); err != nil {
			return nil, err
		}
		o["id"], o["chat"], o["role"], o["content"], o["created"] = id, chat, role, content, created
		result = append(result, o)
	}
	slices.Reverse(result)
	return result, rows.Err()
}

func (t Tx) Append(chat, role, content string, extra Object) (string, error) {
	id := uuid.NewString()
	b, err := json.Marshal(extra)
	if err != nil {
		return "", err
	}
	_, err = t.Exec("INSERT INTO messages(id,chat,role,content,extra,created) VALUES(?,?,?,?,?,?)", id, chat, role, content, string(b), time.Now().UnixMilli())
	return id, err
}

func (t Tx) Update(id, content string, extra Object) error {
	raw, err := json.Marshal(extra)
	if err != nil {
		return err
	}
	_, err = t.Exec("UPDATE messages SET content=?,extra=? WHERE id=?", content, string(raw), id)
	return err
}

func (t Tx) Search(term string) ([]string, error) {
	rows, err := t.Query(`SELECT id FROM objects WHERE kind='chat' AND
 (instr(lower(json_extract(data,'$.title')),?) OR id IN
 (SELECT chat FROM messages WHERE instr(lower(content),?))) ORDER BY updated DESC LIMIT 100`, term, term)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	ids := []string{}
	for rows.Next() {
		var id string
		if err = rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

func sqliteDSN(path string) string {
	u := url.URL{Scheme: "file", Path: filepath.ToSlash(path)}
	return u.String() + "?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)"
}
