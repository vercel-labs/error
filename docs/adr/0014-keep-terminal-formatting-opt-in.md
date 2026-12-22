# Keep terminal formatting opt-in

## Context

`VercelError#toString()` and the default `createErrors` report both called `formatError`. Every import that constructed or reported an error bundled the terminal formatter, including the client readers that browsers use. [Ship a formatter-free class entry](0013-ship-a-formatter-free-class-entry.md) added a second class to avoid that cost. It split the package into two classes that are not `instanceof` each other, and `createErrors` and the client readers still used the formatter.

Hosts rarely show a custom `toString()`. Node's `console.error` and uncaught-error output print the stack. A frame appeared only through string conversion or the default report.

## Decision

The package has one `VercelError` class. Its `toString()` is the inherited `Error#toString()`. Terminal frames come only from `@vercel/error/format` and from ANSI responses built by `errorResponse()`. The class and `createErrors` never import the formatter.

Without `onReport`, `report()` passes the error object to `console.error` only in a browser page, detected by `typeof document !== 'undefined'`. Everywhere else, `report()` writes one line, `<name> [<scope>:<code>]: <message>`, and omits absent identity parts. The line is built from fields read as data and passed through the formatter's sanitizer, and every continuation line gets a library-owned prefix. It never calls `toString()` and never includes metadata, attributes, or the stack.

Callers who want a frame call `formatError()` or pass it in `onReport`.

## Reason

One class keeps every error the package constructs `instanceof VercelError` in every runtime, without export conditions or a second entry. Only callers who print frames pay for the formatter.

The terminal line keeps the safety rule from [Format default reports before console output](0008-format-default-reports-before-console-output.md): caller text reaches a terminal or log drain only after sanitization and line containment. Server-like runtimes cannot be detected reliably by their `process` shape: the Next.js Edge sandbox stubs `process` without `stdout`, yet its console output reaches terminals and log drains. A browser page's console is devtools, which inspects the live object, so only a defined `document` selects it.

## Consequences

`String(error)` and the default report no longer show `reason`, `hint`, `fix`, or `link`.
