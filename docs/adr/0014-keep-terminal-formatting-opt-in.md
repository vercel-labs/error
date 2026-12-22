# Keep terminal formatting opt-in

## Context

`VercelError#toString()` and the default `createErrors` report both called `formatError`. Any bundle that constructed or reported an error included the terminal formatter. That included the client readers that run in browsers. [Ship a formatter-free class entry](0013-ship-a-formatter-free-class-entry.md) added a second class without the formatter. The two classes were not `instanceof` each other, and `createErrors` and the client readers still used the formatter.

Node does not call a custom `toString()` when it prints an error. `console.error` and uncaught-error output print the stack. A frame appeared only through string conversion or the default report.

## Decision

The package has one `VercelError` class. Its `toString()` is the inherited `Error#toString()`. Only `@vercel/error/format` and ANSI responses from `errorResponse()` render frames. The class and `createErrors` never import the formatter.

Without `onReport`, `report()` passes the error object to `console.error` only in a browser page, which it detects with `typeof document !== 'undefined'`. In every other runtime, it writes one line, `<name> [<scope>:<code>]: <message>`, and leaves out absent identity parts. It reads those fields as data, runs the line through the shared sanitizer, and prefixes each continuation line. It never calls `toString()`, and the line never includes metadata, attributes, or the stack.

To print a frame, callers call `formatError()` directly or from `onReport`.

## Reason

With one class, every error the package constructs is `instanceof VercelError` in every runtime. The package needs no export conditions and no second entry. Only callers who print frames pay for the formatter.

The default line keeps the rule from [Format default reports before console output](0008-format-default-reports-before-console-output.md). Caller text reaches a terminal or log drain only after sanitization and line containment.

The report checks for a browser page, not for a server. The shape of `process` does not identify a server. The Next.js Edge sandbox stubs `process` without `stdout`, and its console output still reaches terminals and log drains. In a browser page, the console is devtools, which inspects the live object.

## Consequences

`String(error)` and the default report no longer show `reason`, `hint`, `fix`, or `link`.
