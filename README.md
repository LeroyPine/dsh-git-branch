# DSH Git Branch

A small [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) plugin that shows the current Git branch in the chat composer toolbar.

## Features

- Shows a branch icon and branch name after the permission control and before the model selector
- Hidden when the session's working directory is not a Git repository
- Detached HEAD shows `Detached HEAD <short hash>`
- Refreshes every 4 seconds and immediately when the window gains focus
- Read-only: only runs `git rev-parse` and `git symbolic-ref`

## Install

Clone this repository, then in DeepSeek Harness open **Plugins → Installed → Add plugin** and choose this directory (the folder containing `package.json`).

No build step is required. The bundle is installed by link, so edits to the directory are picked up after the plugin is reloaded.

## How it works

- `index.js` (Host) exposes a small read-only route: `GET /dsh-git-branch/status?sessionId=...`. It resolves the session's working directory through `ctx.sessions` and `ctx.workingDirectory`, then asks Git for the current branch.
- `client.js` (Client) registers a component in the `conversation.input.left` slot and reads the session cwd through the slot's `useSessions` selector.
- It is a normal bundle: `package.json` declares the bundle patch and `dsh.client` entry, and `cordis.patch.yml` inserts the plugin row.

## Requirements

- DeepSeek Harness with client-slot support (tested on 0.3.0-rc.2)
- `git` available on the Host

## License

No license has been added yet.
