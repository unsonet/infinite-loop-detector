//import { IfStatement, BlockStatement, Statement, Directive, ModuleDeclaration, parseScript } from 'espree';
//import { parse } from 'espree';
// @ts-ignore
import * as espree from "espree";
import escodegen from 'escodegen';

let parse = espree.parse;

declare global {
  interface Window {
    detectInfiniteLoop(id: number): boolean
  }
}

type Statement = any;//!fix
type BlockStatement = any;//!fix
type IfStatement = any;//!fix
type ASTNode = any;//Directive | Statement | ModuleDeclaration;

export class InfiniteLoopDetectorService {

  map = {};
  loopObjectCollection: { [id: number]: InstanceType<typeof InfiniteLoopDetectorService.InfiniteLoopDetectionHost> } = {};
  currentId = 0;

  constructor() { }

  /*https://github.com/joker876/infinite-loop-detector/*/
  /*transform.ts*/

  addInfiniteLoopChecks(code: string): string {
    //reset
    this.currentId = 0;
    this.clearAllInfiniteLoopChecks();
    //add checks
    const AST = parse(code, {
      loc: true,
      ecmaVersion: 3,
      allowReserved: true
    });
    for (const node of AST.body) {
      this.checkObjectAndAddCheck(node);
    }
    return escodegen.generate(AST);
  }

  checkObjectAndAddCheck(object: ASTNode): void {
    if (
      object.type == 'ForStatement' ||
      object.type == 'WhileStatement' ||
      object.type == 'DoWhileStatement'
    ) {
      this.currentId++;
      const { line, column } = object.loc!.start;
      const objectToAdd = this.detectInfiniteLoopObject(this.currentId, line, column);
      if (!Array.isArray((object.body as BlockStatement).body)) {
        let body = { ...object.body };
        object.body = this.addBlockStatement(body);
      }
      (object.body as BlockStatement).body.unshift(objectToAdd);
      return;
    }
    else if (object.type == 'IfStatement') {
      this.checkObjectAndAddCheck(object.consequent);
      if (object.alternate) {
        this.checkObjectAndAddCheck(object.alternate);
      }
    }
    else if (object.type == 'SwitchStatement') {
      for (const switchCase of object.cases) {
        for (const consequent of switchCase.consequent) {
          this.checkObjectAndAddCheck(consequent);
        }
      }
    }
    else if (Array.isArray((object as any).body)) {
      for (const node of (object as any).body) {
        this.checkObjectAndAddCheck(node);
      }
    }
  }
  /*end transform.ts*/

  /*objects.ts*/
  addBlockStatement(obj: Statement): BlockStatement {
    return {
      type: 'BlockStatement',
      body: [
        obj,
      ]
    }
  }

  detectInfiniteLoopObject(id: number, line: number, column: number): IfStatement {
    return {
      type: "IfStatement",
      test: {
        type: "CallExpression",
        callee: {
          type: "MemberExpression",
          computed: false,
          object: {
            type: "Identifier",
            name: "window"
          },
          property: {
            type: "Identifier",
            name: "detectInfiniteLoop"
          }
        },
        arguments: [
          {
            type: "Literal",
            value: id
          }
        ]
      },
      consequent: {
        type: "BlockStatement",
        body: [
          {
            type: "ThrowStatement",
            argument: {
              type: "ObjectExpression",
              properties: [
                {
                  type: "Property",
                  key: {
                    type: "Identifier",
                    name: "type"
                  },
                  computed: false,
                  value: {
                    type: "Literal",
                    value: "InfiniteLoopError",
                    raw: "\"InfiniteLoopError\""
                  },
                  kind: "init",
                  method: false,
                  shorthand: false
                },
                {
                  type: "Property",
                  key: {
                    type: "Identifier",
                    name: "line"
                  },
                  computed: false,
                  value: {
                    type: "Literal",
                    value: line
                  },
                  kind: "init",
                  method: false,
                  shorthand: false
                },
                {
                  type: "Property",
                  key: {
                    type: "Identifier",
                    name: "column"
                  },
                  computed: false,
                  value: {
                    type: "Literal",
                    value: column
                  },
                  kind: "init",
                  method: false,
                  shorthand: false
                }
              ]
            }
          }
        ]
      },
      alternate: null
    } as IfStatement;
  }
  /*
  if (detectInfiniteLoop (id)) {
      throw {
          type: "InfiniteLoopError",
          line: line,
          column: col,
      }
  }
  */
  /*end objects.ts*/

  /*detect.ts*/
  clearAllInfiniteLoopChecks(): void {
    this.loopObjectCollection = {};
  }
  detectInfiniteLoop(id: number): boolean {
    const loopObj = this.loopObjectCollection[id];
    if (loopObj) {
      return loopObj.shouldStopExecution();
    }
    this.loopObjectCollection[id] = new InfiniteLoopDetectorService.InfiniteLoopDetectionHost(id);
    return false;
  }

  addDetectionOnWindowObject(): void {
    window.detectInfiniteLoop = this.detectInfiniteLoop;
  }

  static InfiniteLoopDetectionHost = class InfiniteLoopDetectorService {
    readonly identifier!: number;
    firstCall!: number;
    lastCall!: number;

    readonly TIME_LIMIT = 2200;
    readonly TIME_RESET_PERIOD = 10;

    constructor(id: number) {
      this.identifier = id;
      this.firstCall = Date.now();
      this.lastCall = this.firstCall;
    }
    shouldStopExecution(): boolean {
      const now = Date.now();
      if (now - this.lastCall > this.TIME_RESET_PERIOD) {
        this.firstCall = now;
        this.lastCall = now;
        return false;
      }
      this.lastCall = now;
      return now - this.firstCall > this.TIME_LIMIT;
    }
  }
  /*detect.ts*/

  /*https://github.com/xieranmaya/infinite-loop-detector*/
  infiniteLoopDetector(id) {
    if(false){//old:
      if (id in this.map) { // Not the first execution, can be optimized here, performance is too low
        if (Date.now() - this.map[id] > 1000) {
          delete this.map[id]
          throw new Error('Loop runing too long!')
        }
      } else { // For the first run, record the start of the loop. The reason for writing the non-first-run judgment in the preceding if is because the above will be executed more times.
        this.map[id] = Date.now()
      }
    }else{//new 
      if (id in this.loopObjectCollection) { // Not the first execution, can be optimized here, performance is too low
        if (this.loopObjectCollection[id].shouldStopExecution()) {
          delete this.loopObjectCollection[id]
          throw new Error('Loop runing too long!')
        }
      }
    }
  }
  wrap(codeStr) {
    if (typeof codeStr !== 'string') {
      throw new Error('Can only wrap code represented by string, not any other thing at the time! If you want to wrap a function, convert it to string first.')
    }
    
    // this is not a strong regex, but enough to use at the time
    return codeStr.replace(/for *\(.*\{|while *\(.*\{|do *\{/g, (loopHead)=>{
      var id = parseInt((Math.random() * Number.MAX_SAFE_INTEGER) as any);
      this.detectInfiniteLoop(id);//new
      return `if(typeof infiniteLoopDetector !== 'undefined'){infiniteLoopDetector.infiniteLoopDetector(${id})};${loopHead}if(typeof infiniteLoopDetector !== 'undefined'){infiniteLoopDetector.infiniteLoopDetector(${id})};`
    })
  }
  unwrap(codeStr) {
    return codeStr.replace(/if[ \n]{0,}\([^{]+\)\{[ \n]{0,}infiniteLoopDetector\.infiniteLoopDetector[ \n]{0,}\([ \n]{0,}[0-9]*?[ \n]{0,}\)[ \n]{0,}\}[ \n]{0,};/gmi, '')
  }
  /*end https://github.com/xieranmaya/infinite-loop-detector*/
}