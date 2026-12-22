# Ship a formatter-free class entry

## Status

Superseded by [Keep terminal formatting opt-in](0014-keep-terminal-formatting-opt-in.md).

## Context

Root `VercelError#toString()` renders with `formatError`, so every import of the class bundles the terminal formatter. `isVercelError` checks `instanceof` against that class, so it and response data production bundle the formatter too. Browser libraries with tight byte budgets create errors but never print them.

`toString()` is synchronous, so it cannot load the formatter on demand. Registering the formatter later would need an import side effect, which the package does not allow.

## Decision

`@vercel/error/lite` exports a `VercelError` class with the full constructor contract, `toJSON()`, and the package tag, and no `toString()` override. The entry also exports the contract types and nothing else. Root `VercelError` extends the lite class and overrides only `toString()`. `isVercelError` checks `instanceof` against the lite class. `createErrors` and response reconstruction keep constructing root `VercelError`.

A lite instance is not `instanceof` root `VercelError`. Code that accepts both recognizes them through `isVercelError()`, which keeps the tag and field checks from [Recognize cross-realm errors as data, not trust](0003-recognize-cross-realm-errors-as-data-not-trust.md).

## Reason

One class body keeps the two entries from drifting apart. Every root instance is also a lite instance, so no recognition result changes, and root consumers keep the same `toString()`, fields, and types.

A separate entry gives each import one class in every runtime. A `browser` export condition would change `toString()` output by bundler target, and worker bundlers also select `browser`. The entry adds no adapter or dependency, as [Keep the package a thin core without adapters](0006-keep-the-package-a-thin-core-without-adapters.md) requires. Default reports keep formatting before console output, as [Format default reports before console output](0008-format-default-reports-before-console-output.md) requires, because `createErrors` still calls `formatError`.
