// vinext applies its multipart action limit before dispatching route handlers.
// Allow the advertised passport + 10 supporting files (5 MiB each), plus form overhead.
import type { NextConfig } from 'next';
const config: NextConfig = { images: { unoptimized: true }, experimental: { serverActions: { bodySizeLimit: '56mb' } } };
export default config;
