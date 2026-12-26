// Active la vérification des secrets avant chaque commit (lancé par « npm install »).
import { execFileSync } from 'node:child_process';
try { execFileSync('git', ['config', 'core.hooksPath', '.githooks']); } catch { /* pas un dépôt Git */ }
