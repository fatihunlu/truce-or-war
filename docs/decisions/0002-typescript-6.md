# 0002: Pin TypeScript 6.0, not 7.x

Status: accepted (M0)

The brief asks for current stable versions. TypeScript 7.0 (the native compiler) is the current stable release, but typescript-eslint 8.72 supports only `typescript >=4.8.4 <6.1.0`, and the lint rules are a gate (banned APIs must fail CI).

Decision: pin `typescript@6.0.3`. Revisit when typescript-eslint supports 7.x; the code uses nothing that blocks the upgrade.
