# Copilot instructions

## Installing or updating packages

This repo uses pnpm (see `packageManager` in `package.json`). Do not use npm or Corepack.

If the machine cannot reach `registry.npmjs.org` (for example, the TLS handshake fails), do not change the default registry, and do not add `.npmrc` or pnpmfile overrides. Resolving through the default proxy (`packagefeedproxy.microsoft.io`) writes tarball URLs into `pnpm-lock.yaml`. Instead, pass the azcode feed on the command line:

```shell
pnpm add <pkg> --registry=https://devdiv.pkgs.visualstudio.com/DevDiv/_packaging/azcode/npm/registry/
pnpm install --registry=https://devdiv.pkgs.visualstudio.com/DevDiv/_packaging/azcode/npm/registry/
```

After changing dependencies:

- Make sure `pnpm-lock.yaml` has no `tarball:` entries.
- If pnpm reports ignored build scripts for a new dependency that needs them, add the dependency to `allowBuilds` in `pnpm-workspace.yaml`.
- Run `pnpm run build` and `pnpm run lint`.
