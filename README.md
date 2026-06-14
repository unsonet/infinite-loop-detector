# @unsonet/infinite-loop-detector

Detects and prevents infinite JavaScript loops by automatically injecting runtime checks into `for`, `while`, and `do...while` statements.

The library parses source code into an AST using Espree, inserts loop guards, and throws an `InfiniteLoopError` when a loop executes continuously for too long.

## Features

* Detects infinite `for` loops
* Detects infinite `while` loops
* Detects infinite `do...while` loops
* Reports source line and column of the problematic loop
* Works on arbitrary JavaScript code strings
* AST-based transformation (more reliable than regex-only solutions)
* Browser-friendly

## Installation

```bash
npm install @unsonet/infinite-loop-detector
```

## Usage

### Create detector

```ts
import { InfiniteLoopDetectorService } from '@unsonet/infinite-loop-detector';

const detector = new InfiniteLoopDetectorService();
```

### Register runtime checker

The generated code calls `window.detectInfiniteLoop()`, so it must be registered first.

```ts
detector.addDetectionOnWindowObject();
```

### Transform source code

```ts
const source = `
while(true) {
}
`;

const transformed = detector.addInfiniteLoopChecks(source);

console.log(transformed);
```

Generated code becomes similar to:

```js
while (true) {
    if (window.detectInfiniteLoop(1)) {
        throw {
            type: "InfiniteLoopError",
            line: 2,
            column: 0
        };
    }
}
```

### Execute transformed code

```ts
try {
  eval(transformed);
}
catch (error) {
  console.error(error);
}
```

Output:

```js
{
  type: "InfiniteLoopError",
  line: 2,
  column: 0
}
```

---

## Example

### Input

```js
for (;;) {
}
```

### Output

```js
for (;;) {
    if (window.detectInfiniteLoop(1)) {
        throw {
            type: "InfiniteLoopError",
            line: 1,
            column: 0
        };
    }
}
```

---

## Error Object

When an infinite loop is detected, the library throws:

```ts
{
  type: "InfiniteLoopError",
  line: number,
  column: number
}
```

Properties:

| Property | Description                              |
| -------- | ---------------------------------------- |
| type     | Always `"InfiniteLoopError"`             |
| line     | Source code line where the loop starts   |
| column   | Source code column where the loop starts |

---

## Detection Algorithm

Each instrumented loop receives a unique identifier.

For every iteration:

1. Current timestamp is checked.
2. If execution has been continuously running longer than the configured limit, execution is stopped.
3. An `InfiniteLoopError` is thrown.

The detector automatically resets timing when loop execution pauses long enough.

Default values:

```ts
TIME_LIMIT = 2200;       // ms
TIME_RESET_PERIOD = 10;  // ms
```

Meaning:

* A loop may execute continuously for approximately 2.2 seconds.
* If execution pauses for more than 10 ms, the timer is reset.

---

## API

### `addInfiniteLoopChecks(code: string): string`

Transforms JavaScript source code and injects loop guards.

```ts
const transformed = detector.addInfiniteLoopChecks(source);
```

---

### `addDetectionOnWindowObject(): void`

Registers the runtime detection function on the global `window` object.

```ts
detector.addDetectionOnWindowObject();
```

Required before executing transformed code.

---

### `detectInfiniteLoop(id: number): boolean`

Performs runtime loop detection.

Returns:

```ts
true
```

when execution should be interrupted.

Normally used internally.

---

### `clearAllInfiniteLoopChecks(): void`

Clears all stored loop state.

```ts
detector.clearAllInfiniteLoopChecks();
```

---

## Supported Loops

Supported:

```js
for (...) { ... }

while (...) { ... }

do { ... } while (...);
```

Also works when loops are nested inside:

```js
if (...) { ... }

switch (...) { ... }
```

---

## Limitations

* Designed for browser environments (`window.detectInfiniteLoop`).
* Parses code using Espree with `ecmaVersion: 3`.
* Does not analyze recursion.
* Detects runtime infinite loops only.
* Source code must be valid JavaScript.

---

## Credits

Based on ideas from:

* joker876/infinite-loop-detector
* xieranmaya/infinite-loop-detector

with additional AST-based instrumentation and source location reporting.
