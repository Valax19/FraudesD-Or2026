import type { Face } from "@/lib/quiz/display";

const palettes = [
  ["#f1ae7b", "#bb6049", "#301c31", "#5b3143", "#5d2444"],
  ["#96513c", "#64322b", "#17182a", "#303446", "#204662"],
  ["#f6c797", "#d58466", "#872e22", "#c64d2e", "#266660"],
  ["#d78d61", "#98503b", "#341f1b", "#61392e", "#523f82"],
  ["#a55e42", "#673428", "#1a1424", "#342439", "#925039"],
  ["#f6c18a", "#bb7057", "#9d6032", "#db9144", "#245267"],
  ["#cd825e", "#904935", "#24202a", "#473348", "#2f5c46"],
  ["#ecc290", "#bf7e57", "#352929", "#573e38", "#6b3540"],
];

export function Portrait({ face, className = "" }: { face: Face; className?: string }) {
  const i = face.portrait % palettes.length;
  const [skin, shade, hair, light, backdrop] = palettes[i];
  const long = i % 2 === 0;
  const glasses = [1, 2, 6, 7].includes(i);
  if (face.photo) {
    return <span role="img" aria-label={face.name} className={`qp-portrait ${className}`}
      style={{ backgroundImage: `url("/api/quiz/media/${face.photo}")` }} />;
  }
  return <svg viewBox="0 0 360 400" preserveAspectRatio="xMidYMid slice" role="img"
    aria-label={face.name} className={`qp-portrait ${className}`}>
    <path d="M0 0H360V400H0Z" fill={backdrop}/>
    <circle cx="181" cy="174" r="152" fill="#ffdb8d" opacity=".12"/>
    <path fill="none" stroke="#f8d995" opacity=".45" d="M19 240 19 92 90 22H270L341 92V240M26 220V96L94 30H266L334 96V220"/>
    <path fill="#fadb93" d="m41 134 3 12 11 3-11 3-3 12-3-12-11-3 11-3Zm250-74 2 9 10 2-10 2-2 9-2-9-9-2 9-2Z"/>
    <g transform={i === 0 || i === 3 || i === 5 ? "translate(360) scale(-1 1)" : undefined}>
      {long && <path fill={hair} d="M57 321Q84 238 74 148Q64 39 170 37Q272 21 291 127Q288 229 326 307L188 362Z"/>}
      {i === 4 && <circle cx="211" cy="59" r="54" fill={hair}/>}
      <path d="M12 400Q24 325 73 313L137 290H222L302 321Q344 343 352 400Z" fill="#141728"/>
      <path d="M79 316 147 284 219 281 293 315 267 337 306 363 286 400H66L45 364 94 339Z" fill={light}/>
      <path d="m134 222 85-1 6 76 25 10-63 87-70-86 24-14Z" fill={skin}/>
      <path d="m134 222 86-1 3 61-74 35-8-24Z" fill={shade}/>
      <path d="M187 390 121 288 98 306 123 400H243L269 308 235 287Z" fill="#e7d5b9"/>
      <path d="m72 320 50-37 66 117H126L83 359l23-18Zm212-1-49-33-47 114h43l50-47-21-12Z" fill="#1e2334"/>
      <path fill="none" stroke="#d7a956" strokeWidth="2" d="m100 348 33 51m139-51-43 51M115 288l65 110m59-110-47 111"/>
      {!long && <path d="M148 330 183 342 215 326 219 358 183 350 151 362Z" fill="#d6af3e"/>}
      {long && <path d="M148 307Q176 339 213 310L183 360Z" fill="none" stroke="#ebb953" strokeWidth="5"/>}
      <ellipse cx="92" cy="182" rx="19" ry="28" fill={shade}/>
      <ellipse cx="262" cy="176" rx="17" ry="28" fill={shade}/>
      <path d="M95 140Q94 69 175 66Q265 63 259 144L250 211Q244 247 195 268Q177 275 161 268L121 242Q99 225 95 140Z" fill={skin}/>
      <path d="M242 97 257 125 251 202Q248 249 192 268L163 267 129 244Q232 255 227 194L217 157Z" fill={shade} opacity=".53"/>
      <path d="M106 177 155 177 118 201ZM220 175 246 172 239 201Z" fill={shade} opacity=".25"/>
      <path d="M182 155 166 205 190 204" fill={shade}/>
      <path d="M111 147q20-16 46-3M202 144q20-14 40-3" stroke={hair} strokeLinecap="round" fill="none" strokeWidth="8"/>
      {[137,220].map(x => <g key={x}>
        <path d={`M${x - 18} 167q16-14 34-2-17 10-34 2`} fill="#fff5df"/>
        <ellipse cx={x} cy="165" rx="6" ry="7" fill="#241926"/><circle cx={x-1} cy="163" r="1.7" fill="white"/>
      </g>)}
      {!long && (i === 3 || i === 7) && <path d="M98 174 124 220 149 224 167 215 202 214 223 222 250 189 248 225Q232 261 189 277H164L118 248Z" fill={hair}/>}
      <path d="M152 225Q173 234 209 220Q183 253 152 225" fill={long ? "#9e3441" : "#46262d"}/>
      <path d="M154 226Q177 232 205 222Q179 237 154 226" fill="#fff8d3"/>
      {glasses && <g fill="none" stroke="#191d2c" strokeWidth="6">
        <circle cx="136" cy="166" r="29"/><circle cx="221" cy="164" r="29"/>
        <path d="M164 161Q179 154 191 160M104 162 89 156M250 158 265 151"/>
      </g>}
      {long && <g fill="#f6ce69"><path d="m86 194 9 18-9 22-9-22Zm178-4 9 18-9 22-9-22Z"/></g>}
      {i === 1 || i === 4 ? <g fill={hair}>
        {[[98,110],[114,74],[149,61],[184,52],[218,67],[242,78],[255,110]].map(([x,y]) =>
          <circle key={x} cx={x} cy={y} r={i === 4 ? 45 : 32}/>)}
        <path d="M75 132 102 161 120 90 221 76 255 156 275 121 229 49Z"/>
      </g> : <>
        <path d={long ? "M89 182Q60 119 92 73Q149 12 204 51Q291 31 283 177L258 196Q247 125 201 80Q175 130 102 136Z"
          : "M91 166 67 96 81 49 136 62 175 23 228 49 245 39 278 89 255 160 241 106 224 93 131 111 101 93Z"} fill={hair}/>
        <path d={long ? "M87 129Q89 55 194 58Q166 98 87 129M218 65Q266 80 265 144Z" :
          "M86 78 111 70 169 44 156 71 222 53 187 81 107 94Z"} fill={light}/>
      </>}
      {i === 3 && <path d="M71 105Q68 3 168 17Q265 10 271 95L210 86Z" fill="#ab713f"/>}
      {i === 3 && <path d="M66 103Q148 66 275 89L272 117Q158 97 77 131Z" fill="#e5a84d"/>}
    </g>
  </svg>;
}
