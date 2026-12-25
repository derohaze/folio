# Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

Folio is released under the [PolyForm Noncommercial License 1.0.0](../../LICENSE)
(free for non-commercial use; selling or commercial use is not permitted).
This license is not OSI-approved, so SignPath Foundation eligibility is not
currently met. If a signing service is configured, Windows binaries are signed
only from builds produced by this repository's GitHub Actions workflow
([`.github/workflows/windows-release.yml`](../../.github/workflows/windows-release.yml)).
No binary is signed from a developer machine. Unsigned automated builds are
published only with an explicit `UNSIGNED` file name and warning in the release
notes, never as a signed release.

## Team roles and members

* Committers and reviewers: [Repository owner and maintainers](https://github.com/derohaze/folio/graphs/contributors) — changes from outside contributors must be reviewed before merge.
* Approvers: [derohaze (repository owner)](https://github.com/derohaze) — every signing request is approved manually by the approver in SignPath.
* All accounts that can access SignPath or the repository use multi-factor authentication.

## What is signed

* `Folio-windows-x64-setup.exe` (NSIS installer) from tagged releases `v*`.
* Signing uses Authenticode with SHA-256 and trusted timestamping; the installer is never modified after signing.
* Upstream components keep their original signatures. Third-party tools downloaded at runtime (for example the Typst PDF compiler) are verified by pinned SHA-256 hashes and are not signed by this project.

When signing uses the SignPath Foundation certificate, Windows shows
**SignPath Foundation** as the publisher. SmartScreen reputation is separate from
signature validity: a valid signature does not by itself guarantee that
SmartScreen stops showing a warning.

## Privacy policy

See [Privacy Policy](PRIVACY_POLICY.md).

## Verification

```powershell
Get-AuthenticodeSignature .\Folio-windows-x64-setup.exe | Format-List *
signtool verify /pa /all /v .\Folio-windows-x64-setup.exe
Get-FileHash .\Folio-windows-x64-setup.exe -Algorithm SHA256
```

Compare the SHA-256 hash with `SHA256SUMS.txt` in the same release.
