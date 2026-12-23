<script setup>
defineProps({ art: String })
</script>
<template>
  <svg viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
    <g v-if="art === 'coast'">
      <defs>
        <linearGradient id="sea" x2="0" y2="1">
          <stop stop-color="#428ffa" />
          <stop offset="1" stop-color="#78e1ee" />
        </linearGradient>
        <linearGradient id="skyBlue" x2="0" y2="1">
          <stop stop-color="#f0f8ff" stop-opacity="0" />
          <stop offset="1" stop-color="#80d5ff" />
        </linearGradient>
      </defs>
      <path fill="url(#skyBlue)" d="M0 0h200v49H0z" />
      <path
        fill="#fff"
        opacity=".88"
        d="M0 13q13-4 21 6 10-6 18 3l23 2H0zm200 0q-17-7-25 7-12-4-18 6l-36 3h79z"
      />
      <path fill="#7caff3" d="M0 34l13-2 31 10 15-3 12 4 23 3 7 6H0zm200 4-21 4-9-3-19 6-31 3h80" />
      <path fill="url(#sea)" d="M0 48h200v52H0z" />
      <path fill="#3370c0" d="M0 39l31 6 26 12 12 1-22 4H0z" />
      <path
        stroke="#fff"
        opacity=".76"
        d="M54 61h25m2 10h15m-23 4h11m68-20h23m-35 3h15m-51 17h24m-17 3h10m-66 9h30m59-8h47M80 52h19m-86 9h26"
      />
      <path fill="#fff" d="M114 36v31H97zM117 47v20h10zM96 69h33l-6 4h-22z" />
      <path fill="#365b93" d="M115 36h1v33h-1zM99 72h25l-3 2h-18z" />
      <path fill="#225397" d="M0 58l26 4 6 9 22 6 7 8 23 6 8 9H0zm200-2-21 4-17 14-19 9-5 7-15 4-5 6h82z" />
      <path
        fill="#11a890"
        d="M0 48l15 4 5 8 18 4 7 6 12 1 9 10 15 5 5 7-34-7-21 2L0 71zm200 1-23 8-6 10-18 7-4 9 30-9 21-13z"
      />
      <g fill="#fff9ea">
        <path d="M2 51h19v13H2zM24 61h16v12H24zM45 69h12v10H45zM165 66h14v12h-14zM181 55h18v18h-18z" />
      </g>
      <path
        fill="#ff8b62"
        d="M0 51l10-7 13 7zm22 10 9-6 11 6zm21 8 7-5 9 5zm120-3 8-6 10 6zm16-11 10-7 11 7z"
      />
      <path stroke="#5074a6" stroke-width="2.6" d="M7 56v5m7-5v5m15 4v4m6-4v4m16 4v4m119-7v4m17-14v5" />
      <path fill="#128b87" d="M0 63l20 9 13 3 13 12 21 4 6 9H0zm200 0-39 19-5 7-20 11h64z" />
      <path fill="#70cd82" d="M0 78q16-6 28 11 17-4 30 11H0zm200 2q-17-3-23 12-9-4-17 8h40z" />
      <path stroke="#365898" d="M79 27q5-1 7 3 1-5 6-6m7-7q3-1 5 2 1-3 5-4" fill="none" />
    </g>
    <g v-else-if="art === 'write'">
      <defs>
        <linearGradient id="warm" x2=".6" y2="1">
          <stop stop-color="#fff4e4" stop-opacity="0" />
          <stop offset="1" stop-color="#ffd59e" />
        </linearGradient>
      </defs>
      <path fill="url(#warm)" d="M0 0h200v100H0z" />
      <path fill="#fffbef" opacity=".7" d="M135 0h45l-80 83H52zm57 0h8v25l-52 57h-35z" />
      <path fill="#ffb67b" d="M0 75h200v25H0z" />
      <path fill="#ffd28d" d="M77 75h123v10H55zm-77 8h72l-18 17H0z" />
      <path stroke="#814849" d="M163 75l-23-39 20-20 13 4" fill="none" stroke-width="4" />
      <path fill="#f3753c" d="M152 77q1-9 11-9t13 9zM165 16q15-8 23 1l-21 22q-11-10-2-23Z" />
      <path fill="#fff3b5" d="M167 39l21-22q6 18-21 22" />
      <g transform="translate(8 27)">
        <path fill="#648c65" d="M18 29C4 31-1 23-4 11 10 11 15 16 18 29M21 31Q20 4 38 2q0 19-17 29" />
        <path fill="#a1b76c" d="M18 27Q3 16 12-3q13 10 6 30m1 5q4-12 23-11-8 13-23 11" />
        <path fill="#ce6540" d="M7 29h28l-4 20H12z" />
        <path fill="#ff8f53" d="M7 29h16l-3 20h-9z" />
      </g>
      <ellipse cx="106" cy="89" rx="65" ry="6" fill="#dc714a" opacity=".45" />
      <g transform="rotate(-5 93 77)">
        <path fill="#ae5341" d="M50 58h77l14 31-88 4z" />
        <path fill="#f5d1ae" d="M48 55l79-4 11 35-85 5z" />
        <path fill="#fff8ec" d="M44 51q19-6 44 3 12-8 35-5l15 35q-17-5-40 2-23-7-46 1z" />
        <path
          stroke="#e7ac8b"
          fill="none"
          d="M88 54l10 32M55 59q14-3 27 1m-26 4q14-3 28 1m-27 4q14-3 28 1m-27 4q14-3 27 1m-26 4 16-1m22-18q9-5 23-3m-21 8q9-5 23-3m-21 8q9-5 23-3"
        />
        <path fill="#45446c" d="M109 76l28-33 4 4-29 32-7 3z" />
        <path stroke="#ffbc45" stroke-width="2" d="M130 51l4 4" />
      </g>
      <path stroke="white" stroke-width="4" fill="none" d="M177 65q19-4 13 9-3 5-13 4" />
      <path fill="#fffbf5" d="M151 62h31l-3 20q-13 6-25 0z" />
      <ellipse cx="166.5" cy="62" rx="15.5" ry="4" fill="#fff" />
      <ellipse cx="166.5" cy="63" rx="13" ry="2.6" fill="#b96a45" />
    </g>
    <g v-else-if="art === 'health'">
      <defs>
        <linearGradient id="spring" x2="0" y2="1">
          <stop stop-color="#edfcf6" stop-opacity="0" />
          <stop offset="1" stop-color="#9ee3cf" />
        </linearGradient>
      </defs>
      <path fill="url(#spring)" d="M0 0h200v100H0z" />
      <circle fill="#ffdf86" cx="149" cy="32" r="17" />
      <path
        fill="#fff"
        opacity=".9"
        d="M0 28l19-3q12-13 26-2 14-3 20 5zm121 10 26-3q12-9 19-2 14-8 23 2l11 3z"
      />
      <path fill="#7dc7bc" d="M0 34q38 3 91 31l52-17 20 2 37-11v61H0z" />
      <path fill="#42ac91" d="M0 47q45-2 113 30l87-18v41H0z" />
      <path fill="#92d876" d="M0 74Q72 77 125 62t75-6v44H0z" />
      <path fill="#e0e98c" d="M36 100Q122 60 200 59v18l-34 23z" />
      <path fill="#fff6cf" d="M0 97q103-22 200-33v5Q99 80 35 100H0z" />
      <g fill="#27866a">
        <path d="M0 79l8-30 6 22 7-36 10 39 5-22 6 22 7-15 4 16zm163-14 8-28 6 21 9-37 10 38 4-18v23z" />
      </g>
      <g transform="rotate(7 101 48)">
        <path
          stroke="#254866"
          fill="none"
          stroke-width="6"
          stroke-linecap="round"
          stroke-linejoin="round"
          d="M100 52l-9 18-21-3m30-15 19 7-4 23"
        />
        <path stroke="#ff7853" stroke-width="4" stroke-linecap="round" d="M69 65l-3 8m48 9 8 1" />
        <path
          stroke="#bc6444"
          stroke-width="4"
          stroke-linecap="round"
          fill="none"
          d="M105 34l-16 2-8 11m27-12 9 11 13-11"
        />
        <path fill="#fb6444" d="M103 27l11 4-9 25-14-5z" />
        <circle cx="112" cy="21" r="7" fill="#da8862" />
        <path fill="#273657" d="M106 24q-7-12 6-12 10 1 8 7l-8-1-3 7zM105 18q-8-9-12 1t-12 7q19 8 24-8" />
      </g>
      <path fill="#229b78" d="M0 80q27-3 53 20H0zm118 20q40-22 82-23v23z" />
      <path fill="#58c480" d="M150 100q9-14 20-7 17-19 30-8v15zM0 88l28 12H0z" />
      <g fill="#ffdf73">
        <circle v-for="i in 15" :key="i" :cx="(i * 47) % 200" :cy="96 - (i % 7)" r="1.5" />
      </g>
    </g>
    <g v-else>
      <defs>
        <linearGradient id="dusk" x2=".1" y2="1">
          <stop stop-color="#f3efff" stop-opacity="0" />
          <stop offset=".6" stop-color="#b4a2fa" />
          <stop offset="1" stop-color="#ffb9db" />
        </linearGradient>
      </defs>
      <path fill="url(#dusk)" d="M0 0h200v100H0z" />
      <g fill="#fff">
        <path
          v-for="i in 24"
          :key="i"
          :transform="
            'translate(' +
            ((i * 67) % 197) +
            ',' +
            (((i * 47) % 61) + 10) +
            ') scale(' +
            (i % 5 === 1 ? 1 : 0.38) +
            ')'
          "
          d="M0-5Q0 0 4 0Q0 0 0 5Q0 0-4 0Q0 0 0-5"
        />
      </g>
      <circle fill="#ffefb9" cx="53" cy="30" r="15" />
      <ellipse
        cx="53"
        cy="30"
        rx="26"
        ry="5"
        stroke="#fffaf5"
        stroke-width="2.6"
        fill="none"
        transform="rotate(-24 53 30)"
      />
      <path fill="#9789e4" d="M0 57l19 2 12 8 25-5 39 15 47-11 58-24v58H0z" />
      <path fill="#7562c9" d="M0 62l29 9 23-2 38 14 36-1 74-23v41H0z" />
      <path fill="#49459c" d="M0 79q29-5 59 8 31 15 78-3l63-13v29H0z" />
      <g stroke="#352e68" stroke-width="4" fill="none"><path d="M130 49l-23 45m23-45 22 40m-22-40v42" /></g>
      <g transform="rotate(26 131 44)">
        <path fill="#3f367c" d="M86 36h69v17H86zM155 41h21v7h-21z" />
        <path fill="#fff9eb" d="M93 37h51v14H93z" />
        <path fill="#ff986e" d="M102 37h6v15h-6zM147 36h6v17h-6z" />
        <path fill="#272952" d="M82 34h8v21h-8zM172 39h5v11h-5z" />
        <path fill="#c3bcff" d="M117 28h19v5h-19z" />
        <path stroke="#3f367c" stroke-width="3" d="M127 33v5" />
      </g>
      <path fill="#302d72" d="M0 82l25 4 16 7 45 1 40-6 34-2 40-8v22H0z" />
    </g>
  </svg>
</template>
