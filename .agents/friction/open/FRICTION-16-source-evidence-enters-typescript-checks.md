---
summary: Saved upstream source evidence enters project TypeScript checks
work-item: none
branch: d139efe
environment: linux
agent: Codex, GPT-6
---
## Problem
The quest-sync instructions require source evidence under the ignored docs/reference/source-checks folder. Saving upstream calendar files with their original .ts extensions made the project typecheck include those incomplete external sources, producing missing-module errors. ESLint also inspected them and added hundreds of unrelated warnings. This required renaming the evidence and repeating validation.
## Workaround
Keep upstream source evidence as .ts.txt files. The original contents and source URLs remain available without entering project code checks.
## Suggested fix
Specify text-only extensions for downloaded source evidence in the sync instructions, or exclude the evidence folder from code checks.
