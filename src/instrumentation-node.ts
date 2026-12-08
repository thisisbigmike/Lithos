import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";

// Node gives each address it tries only 250ms to connect. On slow or high-latency
// links (and where IPv6 is unreachable) every attempt to Neon, CoinGecko or Helius
// can time out and fail with "fetch failed". Allow 2s per attempt instead.
setDefaultAutoSelectFamilyAttemptTimeout(2000);
