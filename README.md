# AVAC-AI

Lead Generation Automation Software

Shared project between two collaborators.

## Getting started

```
git clone https://github.com/nathanvierhus-cyber/AVAC-AI.git
cd AVAC-AI
```

## Pull request workflow

Nobody pushes directly to `main`. Every change goes through a pull request (PR). GitHub can't enforce this on a free private repo, so we follow it by agreement.

1. **Update `main`** before you start:
   ```
   git checkout main
   git pull
   ```
2. **Create a branch** for the change. Use a short, descriptive name:
   ```
   git checkout -b feature/short-description
   ```
3. **Make your changes and commit** in small, clear steps:
   ```
   git add <files>
   git commit -m "Describe what changed and why"
   ```
4. **Push the branch:**
   ```
   git push -u origin feature/short-description
   ```
5. **Open a pull request** on GitHub, or from the terminal:
   ```
   gh pr create --fill
   ```
6. **Get a review.** Tag the other person and wait for them to look it over and approve it. Don't merge your own PR unless the other person has said it's fine.
7. **Merge** with **Squash and merge** once it's approved, then delete the branch.
8. **Sync your local copy:**
   ```
   git checkout main
   git pull
   ```

### Branch names

- `feature/...` for new functionality
- `fix/...` for bug fixes
- `docs/...` for documentation only

### If your PR has merge conflicts

Pull the latest `main` into your branch, fix the conflicts, then push again:
```
git checkout main && git pull
git checkout your-branch
git merge main
```

## Secrets

Never commit secrets. API keys and credentials go in a local `.env` file, which is git-ignored. Share them privately, not through the repo. Anything pushed stays in the git history even if you delete it later.
