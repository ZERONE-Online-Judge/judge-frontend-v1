import { defineConfig, loadEnv } from 'vite';
import { frontendVersionPlugin } from '@zoj/frontend-update-ui/vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath, URL } from 'node:url';

const repository = fileURLToPath(new URL('.', import.meta.url));

function revision(): string | null {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: repository,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 2000,
    }).trim();
  } catch {
    return null;
  }
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, repository, 'VITE_');
  const lspEnabled =
    (process.env.VITE_LSP_ENABLED ?? env.VITE_LSP_ENABLED) === 'true';
  const lspDevProxy =
    process.env.ZOJ_LSP_DEV_PROXY ??
    loadEnv(mode, repository, '').ZOJ_LSP_DEV_PROXY;
  const ssoOrigin = env.VITE_ZOJ_SSO_ORIGIN?.trim();
  const ssoUrl = ssoOrigin ? new URL(ssoOrigin) : null;
  if (
    ssoUrl &&
    (!['https:', 'http:'].includes(ssoUrl.protocol) ||
      ssoUrl.href !== ssoUrl.origin + '/')
  ) {
    throw new Error('VITE_ZOJ_SSO_ORIGIN must be an HTTP(S) origin');
  }
  const commit = command === 'build' ? revision() : null;
  const configuredVersion =
    commit && ssoUrl
      ? `${commit}-sso-${createHash('sha256').update(ssoUrl.origin).digest('hex').slice(0, 12)}`
      : commit;
  const baseVersion =
    command === 'build'
      ? (process.env.ZOJ_FRONTEND_VERSION?.trim() ?? configuredVersion)
      : '';
  const version =
    baseVersion && lspEnabled ? `${baseVersion}-lsp` : baseVersion;
  if (
    command === 'build' &&
    (!baseVersion ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(baseVersion) ||
      !version ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(version))
  ) {
    throw new Error('Set ZOJ_FRONTEND_VERSION to a valid release identifier');
  }
  return {
    define: {
      'import.meta.env.VITE_FRONTEND_VERSION': JSON.stringify(version),
      'import.meta.env.VITE_LSP_ENABLED': JSON.stringify(
        lspEnabled ? 'true' : 'false',
      ),
      __ZOJ_SSO_ORIGIN__: JSON.stringify(ssoUrl?.origin ?? ''),
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        ...(lspDevProxy
          ? {
              '/lsp/ws': { target: lspDevProxy, ws: true, changeOrigin: false },
            }
          : {}),
        '/api': 'https://contest.zoj.kr',
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      frontendVersionPlugin(version ?? '', commit),
    ],
  };
});
