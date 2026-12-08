---
description: Commit all latest changes and push to GitHub (origin/main)
---

Push the latest updates to the GitHub repository `origin` (`https://github.com/ahmedgfathy/trackleads.git`), branch `main`.

Note: the shell may not have `git` on PATH. If `git` is not recognized, refresh PATH first:

```powershell
$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
```

Steps:

1. Run `git status` to see the current state.
2. If there are changes to commit: stage everything with `git add -A`, then commit.
   - Use `$ARGUMENTS` as the commit message.
   - If `$ARGUMENTS` is empty, write a short, descriptive commit message (imperative mood) based on what actually changed.
3. If the working tree is already clean, skip committing.
4. Push with `git push origin main`.
   - If the push is rejected because the remote has new commits, run `git pull --rebase origin main` first, then push again.
5. Report the result briefly: commit hash, message, and confirmation that `main` was pushed to GitHub.
