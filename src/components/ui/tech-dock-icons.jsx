import { SKILL_MEDIA } from '../../assets';

const CUSTOM_PNG_ICONS = {
  'google-adk': { src: SKILL_MEDIA.googleAdk, bg: '#242938' },
  'genai-sec': { src: SKILL_MEDIA.genAiSecurity, bg: '#242938' },
  'explainable-ai': { src: SKILL_MEDIA.xai, bg: '#FFFFFF' },
  hmac: { src: SKILL_MEDIA.hmacSha256, bg: '#CBD5E1' },
};

/**
 * Renders original official skillicons.dev dark-theme SVGs from /icons/skills/*.svg,
 * custom PNG primitive badges, and matches the 256x256 (#242938, rx=60) squircle format.
 */
export function TechDockIcon({ id, skillIcon, label, color = '#2CE6D8', className = 'h-full w-full' }) {
  if (skillIcon) {
    return (
      <img
        src={`/icons/skills/${skillIcon}.svg`}
        alt={`${label} icon`}
        width={48}
        height={48}
        draggable={false}
        loading="lazy"
        decoding="async"
        className={`${className} block select-none object-contain`}
      />
    );
  }

  const customImg = CUSTOM_PNG_ICONS[id];
  if (customImg) {
    return (
      <div
        className={`${className} flex items-center justify-center p-1.5`}
        style={{ backgroundColor: customImg.bg }}
      >
        <img
          src={customImg.src}
          alt={`${label} badge`}
          width={48}
          height={48}
          draggable={false}
          loading="lazy"
          decoding="async"
          className="h-full w-full select-none object-contain"
        />
      </div>
    );
  }

  return (
    <svg viewBox="0 0 256 256" fill="none" className={className} aria-hidden="true">
      <rect width="256" height="256" rx="60" fill="#242938" />

      {id === 'mcp' && (
        <g transform="translate(7 -4)">
          <path
            d="M54 120L124 50A14.14 14.14 0 0 1 144 70L70 144A14.14 14.14 0 0 0 90 164L168 86A14.14 14.14 0 0 1 188 106L110 184Q104 190 112 198L126 212"
            stroke="#F8FAFC"
            strokeWidth="14"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {id === 'orchestration' && (
        <g>
          <path
            d="M136 94C128 74 124 66 118 66C110 66 104 76 62 158C52 178 68 194 90 186C114 176 132 152 132 136C132 122 124 114 118 114C112 114 104 122 104 136C104 152 122 176 146 186C166 194 182 180 174 162"
            stroke="#F8FAFC"
            strokeWidth="15"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M168 90C170 108 176 114 194 116C176 118 170 124 168 142C166 124 160 118 142 116C160 114 166 108 168 90Z"
            stroke="#2CE6D8"
            strokeWidth="11"
            strokeLinejoin="round"
          />
          <path
            d="M198 63C199.5 72 202 74.5 211 76C202 77.5 199.5 80 198 89C196.5 80 194 77.5 185 76C194 74.5 196.5 72 198 63Z"
            fill="#2CE6D8"
          />
        </g>
      )}

      {id === 'explainable-ai' && (
        <g>
          <path
            d="M32 128s36-60 96-60 96 60 96 60-36 60-96 60-96-60-96-60Z"
            stroke="#F8FAFC"
            strokeWidth="16"
            strokeLinejoin="round"
          />
          <circle cx="128" cy="128" r="34" stroke="#FFB46B" strokeWidth="16" />
          <circle cx="128" cy="128" r="14" fill="#FFB46B" />
        </g>
      )}

      {id === 'genai-sec' && (
        <g>
          <path
            d="M128 38 52 70v56c0 46 33 88 76 100 43-12 76-54 76-100V70l-76-32Z"
            fill="#FFB46B"
            fillOpacity="0.16"
            stroke="#FFB46B"
            strokeWidth="16"
            strokeLinejoin="round"
          />
          <path
            d="m98 130 20 20 42-44"
            stroke="#F8FAFC"
            strokeWidth="18"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {id === 'google-adk' && (
        <g>
          <polygon
            points="128,36 210,82 210,174 128,220 46,174 46,82"
            stroke="#4285F4"
            strokeWidth="15"
            strokeLinejoin="round"
          />
          <polygon
            points="128,76 178,168 78,168"
            stroke="#34A853"
            strokeWidth="15"
            strokeLinejoin="round"
          />
          <circle cx="128" cy="136" r="18" fill="#FBBC05" />
          <circle cx="128" cy="76" r="14" fill="#EA4335" />
        </g>
      )}

      {id === 'jwt-rbac' && (
        <g transform="translate(40 40) scale(7.3333)">
          <path
            fill="#ffffff"
            d="M13.774325 6.5715 13.750825 0.25h-3.525l0.0235 6.3215 1.7625 2.4205 1.7625 -2.4205Z"
          />
          <path
            fill="#ffffff"
            d="M10.2494 17.405025v6.345h3.525v-6.345l-1.7625 -2.4205 -1.7625 2.4205Z"
          />
          <path
            fill="#00f2e6"
            d="m13.774175 17.405 3.713 5.123 2.8435 -2.068 -3.713 -5.123 -2.8435 -0.9165V17.405Z"
          />
          <path
            fill="#00f2e6"
            d="M10.2493 6.571475 6.5128 1.4484875l-2.8435 2.0679875 3.713 5.123 2.867 0.9165v-2.9845Z"
          />
          <path
            fill="#00b9f1"
            d="m7.382275 8.639475 -6.0159975 -1.9505 -1.081 3.337 6.0159975 1.974 2.8435 -0.94 -1.7625 -2.4205Z"
          />
          <path
            fill="#00b9f1"
            d="m14.855225 12.9165 1.7625 2.4205 6.016 1.9505 1.081 -3.337L17.698725 12l-2.8435 0.9165Z"
          />
          <path
            fill="#d63aff"
            d="m17.698725 11.999975 6.016 -1.974 -1.081 -3.337 -6.016 1.9505 -1.7625 2.4205 2.8435 0.94Z"
          />
          <path
            fill="#d63aff"
            d="M6.301275 12 0.2852775 13.9505l1.081 3.337 6.0159975 -1.9505 1.7625 -2.4205L6.301275 12Z"
          />
          <path
            fill="#fb015b"
            d="M7.3823 15.337 3.6693 20.46l2.8435 2.068 3.7365 -5.123V14.4205l-2.867 0.9165Z"
          />
          <path
            fill="#fb015b"
            d="m16.617675 8.639475 3.713 -5.123 -2.8435 -2.0679875 -3.713 5.1229875v2.9845l2.8435 -0.9165Z"
          />
        </g>
      )}

      {id === 'owasp' && (
        <g transform="translate(40 40) scale(7.3333)">
          <path
            d="M15.897 20.503c-0.384 0 -1.782 -2.489 -1.97 -3.198 -0.393 -1.486 -0.308 -2.114 -0.285 -2.314 0.072 -0.613 0.667 -0.92 0.703 -1.748 0.01 -0.256 0.14 -1.535 0.243 -2.534a1.723 1.723 0 0 1 -0.733 -0.343c0.676 0.908 -0.32 1.995 -1.767 3.443 -1.536 1.536 -4.945 2.961 -4.945 2.961s1.425 -3.41 2.961 -4.945c1.13 -1.129 2.04 -1.983 2.816 -1.983 0.22 0 0.427 0.067 0.627 0.216a1.722 1.722 0 0 1 -0.343 -0.733c-0.999 0.103 -2.278 0.232 -2.534 0.244 -0.829 0.036 -1.135 0.63 -1.747 0.702 -0.07 0.008 -0.194 0.024 -0.388 0.024 -0.36 0 -0.963 -0.054 -1.926 -0.31 -0.772 -0.203 -3.648 -1.84 -3.14 -2.045 0.26 -0.105 1.087 -0.176 2.175 -0.176 1.047 0 2.337 0.066 3.596 0.23 1.57 0.205 3.01 0.463 3.992 0.656 0.016 -0.053 0.035 -0.104 0.058 -0.154l-1.004 -0.48s-0.8 -0.92 -0.715 -0.984a0.02 0.02 0 0 1 0.012 -0.003c0.126 0 0.767 0.733 0.829 0.816l0.605 0.202 -0.284 -0.249s-0.388 -1.438 -0.287 -1.472h0.004c0.106 0 0.459 1.25 0.489 1.34 0.07 0.06 0.303 0.152 0.596 0.32l-0.308 -0.79s0.14 -1.305 0.243 -1.305h0.003c0.105 0.021 -0.02 1.089 -0.047 1.221l0.51 0.783a1.31 1.31 0 0 1 0.463 -0.082c0.184 0 0.374 0.036 0.558 0.107 -0.236 -0.502 -0.218 -1.025 0.095 -1.338a0.84 0.84 0 0 1 0.353 -0.209 0.462 0.462 0 0 1 0.457 -0.383c0.127 0 0.254 0.05 0.352 0.148a0.497 0.497 0 0 1 0.147 0.335c0.151 -0.311 0.329 -0.73 0.317 -0.867 -0.03 -0.307 -0.386 -0.852 -0.39 -0.857a0.076 0.076 0 0 1 0.064 -0.119c0.025 0 0.05 0.012 0.064 0.035 0.016 0.023 0.381 0.582 0.414 0.927 0.018 0.198 -0.21 0.696 -0.333 0.95a2.227 2.227 0 0 1 0.873 0.874c0.245 -0.12 0.715 -0.334 0.927 -0.334l0.024 0.001c0.345 0.033 0.904 0.399 0.927 0.414a0.076 0.076 0 0 1 -0.084 0.128c-0.005 -0.004 -0.55 -0.36 -0.857 -0.39h-0.015c-0.15 0 -0.552 0.171 -0.852 0.317 0.12 0.004 0.242 0.053 0.335 0.147a0.482 0.482 0 0 1 0.012 0.681 0.459 0.459 0 0 1 -0.247 0.128 0.845 0.845 0 0 1 -0.21 0.354 0.924 0.924 0 0 1 -0.67 0.255c-0.212 0 -0.441 -0.055 -0.667 -0.16 0.132 0.343 0.142 0.708 0.025 1.02l0.783 0.51c0.095 -0.019 0.666 -0.088 0.993 -0.088 0.13 0 0.222 0.011 0.228 0.04 0.02 0.106 -1.305 0.247 -1.305 0.247l-0.79 -0.308c0.168 0.293 0.26 0.527 0.32 0.596 0.091 0.03 1.374 0.392 1.34 0.493 -0.004 0.012 -0.026 0.017 -0.063 0.017 -0.283 0 -1.41 -0.304 -1.41 -0.304l-0.248 -0.284 0.202 0.605c0.087 0.065 0.876 0.755 0.813 0.841 -0.004 0.005 -0.009 0.007 -0.016 0.007 -0.139 0 -0.967 -0.722 -0.967 -0.722l-0.481 -1.004a1.18 1.18 0 0 1 -0.154 0.058c0.193 0.982 0.451 2.422 0.656 3.992 0.335 2.569 0.26 5.261 0.054 5.77 -0.016 0.041 -0.042 0.06 -0.076 0.06M12 24C5.373 24 0 18.627 0 12S5.373 0 12 0s12 5.373 12 12 -5.373 12 -12 12m0 -22.153C6.393 1.847 1.847 6.393 1.847 12S6.393 22.153 12 22.153 22.153 17.607 22.153 12 17.607 1.847 12 1.847Z"
            fill="#F8FAFC"
          />
        </g>
      )}

      {id === 'hmac' && (
        <g>
          <rect
            x="58"
            y="112"
            width="140"
            height="96"
            rx="22"
            fill="#2CE6D8"
            fillOpacity="0.16"
            stroke="#2CE6D8"
            strokeWidth="16"
          />
          <path d="M92 112V86a36 36 0 0 1 72 0v26" stroke="#F8FAFC" strokeWidth="16" />
          <path
            d="M100 160h56m-36-18-8 36m28-36-8 36"
            stroke="#2CE6D8"
            strokeWidth="14"
            strokeLinecap="round"
          />
        </g>
      )}

      {id === 'dataplex' && (
        <g>
          <path
            d="M128 52 192 89v78l-64 37-64-37V89l64-37Z"
            stroke="#669DF6"
            strokeWidth="12"
            strokeLinejoin="round"
          />
          <path
            d="M128 52v76m0 0-64 39m64-39 64 39"
            stroke="#4285F4"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <circle cx="128" cy="52" r="14" fill="#AECBFA" />
          <circle cx="64" cy="89" r="13" fill="#4285F4" />
          <circle cx="192" cy="89" r="13" fill="#4285F4" />
          <circle cx="64" cy="167" r="13" fill="#669DF6" />
          <circle cx="192" cy="167" r="13" fill="#669DF6" />
          <circle cx="128" cy="204" r="14" fill="#AECBFA" />
          <circle cx="128" cy="128" r="17" fill="#2CE6D8" />
        </g>
      )}

      {id === 'bigquery' && (
        <g>
          {/* Outer magnifying lens */}
          <circle
            cx="116"
            cy="116"
            r="64"
            stroke="#4285F4"
            strokeWidth="20"
          />
          {/* Handle */}
          <path
            d="M163 163l46 46"
            stroke="#2563EB"
            strokeWidth="26"
            strokeLinecap="round"
          />
          {/* 3 vertical BigQuery analytics bars inside lens */}
          <rect x="82" y="112" width="16" height="36" rx="4" fill="#669DF6" />
          <rect x="108" y="88" width="16" height="60" rx="4" fill="#4285F4" />
          <rect x="134" y="118" width="16" height="30" rx="4" fill="#AECBFA" />
        </g>
      )}

      {![
        'mcp',
        'orchestration',
        'explainable-ai',
        'genai-sec',
        'google-adk',
        'dataplex',
        'bigquery',
        'jwt-rbac',
        'owasp',
        'hmac',
      ].includes(id) && (
          <rect x="64" y="64" width="128" height="128" rx="24" stroke={color} strokeWidth="16" />
        )}
    </svg>
  );
}
