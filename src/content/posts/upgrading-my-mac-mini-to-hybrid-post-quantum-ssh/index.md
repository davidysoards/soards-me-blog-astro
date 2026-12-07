---
title: Upgrading My Mac mini to Hybrid Post-Quantum SSH
description: Running OpenSSH 10.6 via Homebrew and launchd for hybrid post-quantum host authentication on macOS.
pubDate: 2026-12-07T12:00:00.000Z
heroImage: upgrading-my-mac-mini-to-hybrid-post-quantum-ssh.webp
tags:
  - macos
  - ssh
  - security
  - homelab
---

In early December 2026, a <a href="https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities" target="_blank" rel="noopener">joint statement from CISA, NSA, and ONCD</a> and a <a href="https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security" target="_blank" rel="noopener">follow-up from NIST</a> pushed for faster adoption of post-quantum cryptography. The agencies noted that recent AI cryptographic findings aren't an immediate, widespread threat to active algorithms, and Ed25519 hasn't been broken. Still, the news prompted me to **check what my own SSH setup was actually negotiating**.

I do most of my remote development from a MacBook connected over Tailscale to an always-on Mac mini. SSH splits its cryptography across three separate operations:

| Operation           | Purpose                           | Hybrid PQ algorithm |
| ------------------- | --------------------------------- | ------------------- |
| Key exchange        | Establish a shared session secret | ML-KEM-768 + X25519 |
| Host authentication | Verify the server's identity      | ML-DSA-44 + Ed25519 |
| User authentication | Verify the client's identity      | ML-DSA-44 + Ed25519 |

Key exchange protects recorded traffic from being decrypted later. Host and user authentication use signatures to verify identities so an attacker can't impersonate the server or the user.

## Checking what Apple's OpenSSH already negotiates

Apple's bundled OpenSSH on my MacBook reported `10.3p1`. Running `ssh -v` shows what the client and server actually negotiate (supported algorithms from `ssh -Q` aren't always what gets used):

```sh
ssh -v user@host
```

```text
debug1: kex: algorithm: mlkem768x25519-sha256
debug1: kex: host key algorithm: ssh-ed25519
```

**Key exchange was already hybrid post-quantum, while host authentication was still classical Ed25519.** Running `ssh -Q key | grep mldsa` returned nothing.

## Upgrading the client vs. the server

<a href="https://www.openssh.org/txt/release-10.6" target="_blank" rel="noopener">OpenSSH 10.6</a> enabled hybrid `ssh-mldsa44-ed25519` signatures for host and user keys.

**Updating the SSH client on macOS is trivial** and only takes a Homebrew install:

```sh
brew install openssh
```

Homebrew installs `ssh` at `/opt/homebrew/bin/ssh` without touching Apple's copy at `/usr/bin/ssh`. After installing, check that your shell picks up Homebrew's `ssh` and that it lists hybrid ML-DSA support:

```sh
command -v ssh
# /opt/homebrew/bin/ssh

ssh -V
# OpenSSH_10.6p2, OpenSSL 4.1.1 1 Dec 2026

ssh -Q key | grep mldsa
# ssh-mldsa44-ed25519
# ssh-mldsa44-ed25519-cert
```

If `command -v ssh` still prints `/usr/bin/ssh`, make sure Homebrew's shell environment is loaded so `/opt/homebrew/bin` comes before `/usr/bin` in your `PATH`.

**Updating the server on the Mac mini is slightly more complicated.** Running `brew install openssh` on the Mac mini puts `sshd` at `/opt/homebrew/sbin/sshd` and generates its own host keys under `/opt/homebrew/etc/ssh/` (including an `mldsa44-ed25519` key, separate from Apple's). Homebrew doesn't include a background service for it, though (so you can't just run `brew services start openssh`), and it doesn't replace macOS Remote Login.

## Running Homebrew sshd alongside Apple Remote Login

Rather than modifying Apple's SSH service, I **set up Homebrew's `sshd` on port 2222 as its own `launchd` LaunchDaemon**. Leaving Apple's Remote Login running on port 22 gave me a fallback until the new daemon was verified.

<figure>
<svg role="img" aria-label="MacBook with OpenSSH 10.6p2 connecting over Tailscale to the Mac mini, with Homebrew sshd on port 2222 via a custom LaunchDaemon and Apple Remote Login on port 22 as a migration fallback" font-family="-apple-system, &quot;system-ui&quot;, &quot;Segoe UI&quot;, sans-serif" font-weight="430" fill="currentColor" style="max-width: 460px; width: 100%; margin: 0 auto; display: block; color: var(--color-ink);" viewBox="0 0 340 238" xmlns="http://www.w3.org/2000/svg"><rect x="105" y="5" width="130" height="45" rx="7" fill="#64748b" fill-opacity=".09" stroke="#64748b"/><text x="170" y="23" text-anchor="middle" font-size="12" font-weight="600" fill="currentColor">MacBook</text><text x="170" y="38" text-anchor="middle" font-size="10" fill="currentColor">OpenSSH 10.6p2</text><path d="M170 50 V78" stroke="currentColor" opacity=".5" stroke-width="1.3"/><rect x="121" y="78" width="98" height="27" rx="13" fill="#64748b" fill-opacity=".12" stroke="#64748b"/><text x="170" y="95" text-anchor="middle" font-size="11" fill="currentColor">Tailscale</text><path d="M170 105 V117 H255 V147" fill="none" stroke="#16a34a" stroke-width="1.8"/><path d="M251 141 L255 148 L259 141" fill="none" stroke="#16a34a" stroke-width="1.8"/><path d="M170 117 H85 V147" fill="none" stroke="#94a3b8" stroke-width="1.3" stroke-dasharray="4 4"/><rect x="5" y="130" width="330" height="102" rx="9" fill="none" stroke="#64748b" stroke-opacity=".6"/><rect x="15" y="149" width="140" height="55" rx="5" fill="#64748b" fill-opacity=".08" stroke="#94a3b8" stroke-dasharray="4 3"/><text x="85" y="165" text-anchor="middle" font-size="11" fill="currentColor">Apple Remote Login</text><text x="85" y="180" text-anchor="middle" font-size="11" fill="currentColor">Port 22</text><text x="85" y="194" text-anchor="middle" font-size="10" fill="#94a3b8">Migration fallback</text><rect x="185" y="149" width="140" height="55" rx="5" fill="#16a34a" fill-opacity=".07" stroke="#16a34a"/><text x="255" y="165" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor">Homebrew sshd</text><text x="255" y="180" text-anchor="middle" font-size="11" fill="currentColor">Port 2222</text><text x="255" y="194" text-anchor="middle" font-size="10" fill="#16a34a">Custom LaunchDaemon</text><text x="170" y="222" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor">Mac mini</text></svg>
</figure>

Create a separate config file at `/usr/local/etc/sshd_config`:

```sh
sudo mkdir -p /usr/local/etc
sudo nano /usr/local/etc/sshd_config
```

```ssh-config
Port 2222
AllowUsers <your-user>
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
UsePAM yes
AuthorizedKeysFile .ssh/authorized_keys
Subsystem sftp internal-sftp
```

You don't need any extra crypto settings here, since OpenSSH 10.6 uses the hybrid algorithms by default. Like Apple's Remote Login, this accepts connections from both your local network and Tailscale unless you restrict it with `ListenAddress` or a firewall rule.

Validate the config (no output means it passed):

```sh
sudo /opt/homebrew/sbin/sshd -t -f /usr/local/etc/sshd_config
```

Next, create `/Library/LaunchDaemons/local.openssh.plist` so macOS starts `sshd` at boot and keeps it running even when nobody is logged in:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>local.openssh</string>
    <key>ProgramArguments</key>
    <array>
        <string>/opt/homebrew/opt/openssh/sbin/sshd</string>
        <string>-D</string>
        <string>-f</string>
        <string>/usr/local/etc/sshd_config</string>
    </array>
    <key>KeepAlive</key>
    <true/>
</dict>
</plist>
```

Pointing to `/opt/homebrew/opt/openssh/sbin/sshd` means the plist keeps working after future Homebrew upgrades, and `-D` keeps `sshd` in the foreground so `launchd` can manage it.

Set permissions, lint the plist, start the service, and confirm it's running:

```sh
sudo chown root:wheel /Library/LaunchDaemons/local.openssh.plist
sudo chmod 644 /Library/LaunchDaemons/local.openssh.plist
plutil -lint /Library/LaunchDaemons/local.openssh.plist
sudo launchctl bootstrap system /Library/LaunchDaemons/local.openssh.plist
sudo launchctl print system/local.openssh
```

## Verifying the connection and disabling Remote Login

From the MacBook, test port 2222 while requesting the hybrid host key algorithm (you'll be prompted to trust the new host key since Homebrew's daemon uses its own keys):

```sh
ssh -v -p 2222 -o HostKeyAlgorithms=ssh-mldsa44-ed25519 user@host
```

Once that works, add `Port 2222` to your host entry in `~/.ssh/config`:

```ssh-config
Host mac-mini
    HostName 100.x.y.z  # Tailscale IP, MagicDNS name, or local IP
    User <your-user>
    Port 2222
```

Reconnect with `ssh -v mac-mini` (without forcing any algorithms). In the verbose output, look for both sides reporting `OpenSSH_10.6` and the host key algorithm switching from `ssh-ed25519` to `ssh-mldsa44-ed25519`:

```text
debug1: Local version string SSH-2.0-OpenSSH_10.6
debug1: Remote protocol version 2.0, remote software version OpenSSH_10.6
debug1: kex: algorithm: mlkem768x25519-sha256
debug1: kex: host key algorithm: ssh-mldsa44-ed25519
```

On desktop, Ghostty, Zed, Herdr, ChatGPT, and the 1Password SSH agent all picked up port 2222 from `~/.ssh/config`. For Herdr and ChatGPT on iOS, I updated the port to 2222 in each app's connection settings.

After testing, I disabled Apple's Remote Login under System Settings > General > Sharing > Remote Login (Screen Sharing stays independent) and confirmed port 22 no longer responds:

```sh
ssh -o ConnectTimeout=5 -p 22 mac-mini
```

## What's still blocked: user authentication

The server already accepts `ssh-mldsa44-ed25519` user keys (and OpenSSH can generate them with `ssh-keygen -t mldsa44-ed25519`), so the remaining blocker is client support:

- **1Password SSH agent:** My MacBook key lives in 1Password. In their <a href="https://1password.com/blog/what-nsas-post-quantum-guidance-means-for-1password-customers" target="_blank" rel="noopener">December 4 response to the NSA guidance</a>, 1Password said they're targeting Q1 2027 for OpenSSH 10.6 hybrid ML-DSA/Ed25519 signatures, so I'd rather wait than run a separate key workflow outside 1Password.
- **ChatGPT on iOS:** I was disappointed to see how limited its SSH key support is. The app requires an unencrypted PEM private key in PKCS#8 (Ed25519 or ECDSA) or SEC1 ECDSA format, and rejects OpenSSH key formats altogether.

![ChatGPT iOS private key format dialog listing unencrypted PEM PKCS#8 Ed25519 or ECDSA and SEC1 ECDSA keys, noting that OpenSSH, RSA, DSA, and public keys won't work](./images/chat-gpt-formats.png)

Since those Ed25519 keys are still authorized and the server still allows older algorithms for compatibility, this is **not a completely post-quantum SSH setup yet**. Once 1Password and mobile clients catch up, the rest of the migration is adding hybrid keys and revoking the old Ed25519 entries.

## Updating and returning to Apple's OpenSSH later

The only extra maintenance is **restarting `sshd` after a `brew upgrade openssh`**. Run it over Screen Sharing or at the machine so you don't cut off your own SSH session.

```sh
sudo /opt/homebrew/sbin/sshd -t -f /usr/local/etc/sshd_config && \
sudo launchctl kickstart -k system/local.openssh
```

Once macOS ships hybrid signature support in its bundled OpenSSH, **switching back is a few commands**. Re-enable Remote Login, test `ssh -v -p 22 mac-mini` to confirm the negotiated algorithms, then remove the custom daemon:

```sh
sudo launchctl bootout system/local.openssh
sudo rm /Library/LaunchDaemons/local.openssh.plist
sudo rm /usr/local/etc/sshd_config
brew uninstall openssh
```

Remove `Port 2222` from `~/.ssh/config` and any mobile clients, and you're back on Apple's built-in setup. Until then, I have hybrid key exchange and host authentication working, and the server is ready whenever user-key clients catch up.
