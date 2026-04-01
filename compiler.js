// ──────────────────────────────────────────
// AkashPP IDE Controller
// ──────────────────────────────────────────

const TkType = { INT_KW:'INT', FLOAT_KW:'FLOAT', ID:'ID', NUMBER:'NUM', FLOAT_NUMBER:'FNUM', ASSIGN:'=', PLUS:'+', MINUS:'-', MUL:'*', DIV:'/', NEWLINE:'\n', EOF:'EOF', UNK:'?' };

class Lexer {
    constructor(src) { this.src = src; this.pos = 0; }
    peek() { return this.pos < this.src.length ? this.src[this.pos] : '\0'; }
    advance() { return this.pos < this.src.length ? this.src[this.pos++] : '\0'; }
    skipWS() { while([' ','\t','\r'].includes(this.peek())) this.advance(); }
    
    nextToken() {
        this.skipWS();
        let c = this.peek();
        if(c === '\0') return { type: TkType.EOF, val: '' };
        if(c === '\n') { this.advance(); return { type: TkType.NEWLINE, val: '\\n' }; }
        if(/[a-zA-Z]/.test(c)) {
            let id = ''; while(/[a-zA-Z0-9]/.test(this.peek())) id += this.advance();
            if(id === 'int') return { type: TkType.INT_KW, val: id };
            if(id === 'float') return { type: TkType.FLOAT_KW, val: id };
            return { type: TkType.ID, val: id };
        }
        if(/[0-9]/.test(c)) {
            let n = '', f = false;
            while(/[0-9.]/.test(this.peek())) {
                if(this.peek() === '.') f = true;
                n += this.advance();
            }
            return { type: f ? TkType.FLOAT_NUMBER : TkType.NUMBER, val: n };
        }
        let op = this.advance();
        if(op === '=') return { type: TkType.ASSIGN, val: op };
        if(op === '+') return { type: TkType.PLUS, val: op };
        if(op === '-') return { type: TkType.MINUS, val: op };
        if(op === '*') return { type: TkType.MUL, val: op };
        if(op === '/') return { type: TkType.DIV, val: op };
        return { type: TkType.UNK, val: op };
    }
    
    tokenize() {
        let tks = [];
        while(true) {
            let t = this.nextToken();
            tks.push(t);
            if(t.type === TkType.EOF) break;
        }
        return tks;
    }
}

const ExprType = { INT: 'int', FLOAT: 'float', UNK: 'unknown' };

class ASTNode {
    constructor() { this.exprType = ExprType.UNK; }
    html() { return ""; }
}
class NumberNode extends ASTNode {
    constructor(val, isF) { super(); this.val = val; this.exprType = isF ? ExprType.FLOAT : ExprType.INT; }
    html() { return `<div class="ast-node"><span class="ast-node-header">Number(${this.val})</span><span class="ast-type-tag">${this.exprType}</span></div>`; }
}
class IdentifierNode extends ASTNode {
    constructor(name) { super(); this.name = name; }
    html() { return `<div class="ast-node"><span class="ast-node-header">ID(${this.name})</span><span class="ast-type-tag">${this.exprType}</span></div>`; }
}
class IntToFloatNode extends ASTNode {
    constructor(expr) { super(); this.expr = expr; this.exprType = ExprType.FLOAT; }
    html() { return `<div class="ast-node ast-cast"><span class="ast-node-header" style="color:#d97706">⚠ Implicit Cast (int → float)</span><div class="ast-children">${this.expr.html()}</div></div>`; }
}
class BinOpNode extends ASTNode {
    constructor(l, op, r) { super(); this.left = l; this.op = op; this.right = r; }
    html() { return `<div class="ast-node"><span class="ast-node-header">BinOp( ${this.op} )</span><span class="ast-type-tag">${this.exprType}</span><div class="ast-children">${this.left.html()}${this.right.html()}</div></div>`; }
}
class VarDeclNode extends ASTNode {
    constructor(type, name) { super(); this.type = type; this.name = name; }
    html() { return `<div class="ast-node"><span class="ast-node-header">Declaration</span><div class="ast-children"><div class="ast-node">Type: <span class="ast-type-tag">${this.type}</span> <br> Target: ID(${this.name})</div></div></div>`; }
}
class AssignNode extends ASTNode {
    constructor(name, right) { super(); this.name = name; this.right = right; }
    html() { return `<div class="ast-node"><span class="ast-node-header">Assignment (=)</span><span class="ast-type-tag">${this.exprType}</span><div class="ast-children"><div class="ast-node">Target: ID(${this.name})</div>${this.right.html()}</div></div>`; }
}
class ProgramNode extends ASTNode {
    constructor() { super(); this.stmts = []; }
    html() { let s = `<div class="ast-node"><span class="ast-node-header">Program Root</span><div class="ast-children">`; for(let stmt of this.stmts) s += stmt.html(); return s + `</div></div>`; }
}

class Parser {
    constructor(tks) { this.t = tks; this.p = 0; }
    peek() { return this.p < this.t.length ? this.t[this.p] : { type: TkType.EOF, val: '' }; }
    advance() { return this.p < this.t.length ? this.t[this.p++] : { type: TkType.EOF, val: '' }; }
    match(tk) { if(this.peek().type === tk) { this.advance(); return true; } return false; }
    
    parse() {
        let prog = new ProgramNode();
        while(this.peek().type !== TkType.EOF) {
            while(this.match(TkType.NEWLINE));
            if(this.peek().type === TkType.EOF) break;
            prog.stmts.push(this.parseStmt());
        }
        return prog;
    }
    parseStmt() {
        if(this.peek().type === TkType.INT_KW || this.peek().type === TkType.FLOAT_KW) return this.parseDecl();
        return this.parseAssign();
    }
    parseDecl() {
        let typeTk = this.advance();
        let et = typeTk.type === TkType.INT_KW ? ExprType.INT : ExprType.FLOAT;
        let idTk = this.advance();
        if(idTk.type !== TkType.ID) throw new Error("Expected ID after type declaration");
        return new VarDeclNode(et, idTk.val);
    }
    parseAssign() {
        let idTk = this.advance();
        if(idTk.type !== TkType.ID) throw new Error("Expected ID for assignment");
        if(!this.match(TkType.ASSIGN)) throw new Error("Expected '=' after ID");
        return new AssignNode(idTk.val, this.parseExpr());
    }
    parseExpr() {
        let l = this.parseTerm();
        while(this.peek().type === TkType.PLUS || this.peek().type === TkType.MINUS) {
            let op = this.advance();
            l = new BinOpNode(l, op.val, this.parseTerm());
        }
        return l;
    }
    parseTerm() {
        let l = this.parseFactor();
        while(this.peek().type === TkType.MUL || this.peek().type === TkType.DIV) {
            let op = this.advance();
            l = new BinOpNode(l, op.val, this.parseFactor());
        }
        return l;
    }
    parseFactor() {
        let tk = this.advance();
        if(tk.type === TkType.NUMBER) return new NumberNode(tk.val, false);
        if(tk.type === TkType.FLOAT_NUMBER) return new NumberNode(tk.val, true);
        if(tk.type === TkType.ID) return new IdentifierNode(tk.val);
        throw new Error("Unexpected token: " + tk.val);
    }
}

class SemanticAnalyzer {
    constructor() { this.sym = new Map(); this.hasWarning = false; }
    analyze(prog) {
        for(let s of prog.stmts) {
            if(s instanceof VarDeclNode) {
                if(this.sym.has(s.name)) throw new Error("Variable already declared: " + s.name);
                this.sym.set(s.name, s.type);
            } else if(s instanceof AssignNode) {
                if(!this.sym.has(s.name)) throw new Error("Undeclared variable: " + s.name);
                let tt = this.sym.get(s.name);
                s.exprType = tt;
                this.analyzeExpr(s.right);
                let rt = s.right.exprType;
                
                if(tt === ExprType.INT && rt === ExprType.FLOAT) 
                    throw new Error("Type mismatch: float -> int assignment is invalid");
                
                if(tt === ExprType.FLOAT && rt === ExprType.INT) {
                    this.hasWarning = true;
                    s.right = new IntToFloatNode(s.right);
                }
            }
        }
    }
    analyzeExpr(n) {
        if(n instanceof IdentifierNode) {
            if(!this.sym.has(n.name)) throw new Error("Undeclared variable used in expression: " + n.name);
            n.exprType = this.sym.get(n.name);
        } else if (n instanceof BinOpNode) {
            this.analyzeExpr(n.left); this.analyzeExpr(n.right);
            if(n.left.exprType === ExprType.FLOAT || n.right.exprType === ExprType.FLOAT) {
                n.exprType = ExprType.FLOAT;
                if(n.left.exprType === ExprType.INT) n.left = new IntToFloatNode(n.left);
                if(n.right.exprType === ExprType.INT) n.right = new IntToFloatNode(n.right);
            } else {
                n.exprType = ExprType.INT;
            }
        }
    }
    htmlSym() {
        if(this.sym.size === 0) return "";
        let s = `<div class="sym-table"><b><span style="color:#16a34a">✓ Validated Symbol Map</span></b><br><div style="margin-top:12px;display:flex;gap:12px;flex-wrap:wrap;">`;
        for(let [k,v] of this.sym) s += `<div><span class="token-pill token-id" style="padding:4px 12px;font-size:1rem">${k}</span> : <span class="ast-type-tag">${v}</span></div>`;
        s += `</div></div>`;
        return s;
    }
}

class TACGen {
    constructor() { this.tc = 0; this.c = []; }
    nt() { return "t" + (++this.tc); }
    genE(n) {
        if(n instanceof NumberNode) return n.val;
        if(n instanceof IdentifierNode) return n.name;
        if(n instanceof IntToFloatNode) {
            let a = this.genE(n.expr), t = this.nt();
            this.c.push({op: "i2f", a1: a, a2: "", r: t});
            return t;
        }
        if(n instanceof BinOpNode) {
            let l = this.genE(n.left), r = this.genE(n.right), t = this.nt();
            this.c.push({op: n.op, a1: l, a2: r, r: t});
            return t;
        }
        return "";
    }
    gen(prog) {
        for(let s of prog.stmts) {
            if(s instanceof AssignNode) {
                let r = this.genE(s.right);
                this.c.push({op: "=", a1: r, a2: "", r: s.name});
            }
        }
    }
    html() {
        let s = `<div style="display:flex;flex-direction:column;">`;
        for(let i of this.c) {
            if(i.op === "=") s += `<div class="tac-row"><span class="tac-code"><span class="tac-reg">${i.r}</span> = ${i.a1}</span></div>`;
            else if(i.op === "i2f") s += `<div class="tac-row"><span class="tac-code"><span class="tac-reg">${i.r}</span> = (float) ${i.a1}</span><span class="ast-type-tag" style="background:#fffbeb;color:#d97706">CAST</span></div>`;
            else s += `<div class="tac-row"><span class="tac-code"><span class="tac-reg">${i.r}</span> = ${i.a1} <b>${i.op}</b> ${i.a2}</span></div>`;
        }
        return s + `</div>`;
    }
}

class Optimizer {
    opt(inp) {
        let o = [];
        for(let i of inp) {
            let isMath = ["+","-","*","/"].includes(i.op);
            let isNum1 = i.a1 && !isNaN(i.a1);
            let isNum2 = i.a2 && !isNaN(i.a2);
            if(isMath && isNum1 && isNum2) {
                let a = parseFloat(i.a1), b = parseFloat(i.a2), r = 0;
                if(i.op==="+") r=a+b; else if(i.op==="-") r=a-b; else if(i.op==="*") r=a*b; else if(i.op==="/") r=a/b;
                let rs = Number.isInteger(r) ? r.toString() : r.toFixed(5);
                o.push({op: "=", a1: rs, a2: "", r: i.r, wasOpt: true});
            } else {
                o.push(i);
            }
        }
        return o;
    }
    html(inp) {
        let s = `<div style="display:flex;flex-direction:column;">`;
        for(let i of inp) {
            let badge = i.wasOpt ? `<span class="ast-type-tag" style="background:#ecfdf5;color:#10b981;float:right;">⚡ COMPILE-TIME FOLDING</span>` : "";
            if(i.op === "=") s += `<div class="tac-row"><span class="tac-code"><span class="tac-reg">${i.r}</span> = ${i.a1}</span>${badge}</div>`;
            else if(i.op === "i2f") s += `<div class="tac-row"><span class="tac-code"><span class="tac-reg">${i.r}</span> = (float) ${i.a1}</span></div>`;
            else s += `<div class="tac-row"><span class="tac-code"><span class="tac-reg">${i.r}</span> = ${i.a1} <b>${i.op}</b> ${i.a2}</span></div>`;
        }
        return s + `</div>`;
    }
}

class CodeGen {
    html(c) {
        let s = `<div class="asm-container"><div class="asm-code">`;
        for(let i of c) {
            if(i.op === "=") s += `<div><span class="asm-inst">MOV</span> <span class="asm-reg">${i.r}</span>, ${i.a1}</div>`;
            else if(i.op === "i2f") s += `<div><span class="asm-inst">CVT.S.W</span> <span class="asm-reg">${i.r}</span>, ${i.a1}</div>`;
            else {
                s += `<div><span class="asm-inst">MOV</span> <span class="asm-reg">${i.r}</span>, ${i.a1}</div>`;
                let opc = i.op==="+"?"ADD":i.op==="-"?"SUB":i.op==="*"?"MUL":"DIV";
                s += `<div><span class="asm-inst">${opc}</span> <span class="asm-reg">${i.r}</span>, ${i.a2}</div>`;
            }
        }
        return s + `</div></div>`;
    }
}

// ──────────────────────────────────────────
// IDE Application Orchestrator
// ──────────────────────────────────────────

const btnStart = document.getElementById("btnStart");
const sourceCode = document.getElementById("sourceCode");
const tabs = document.querySelectorAll(".tab-phase");
const views = document.querySelectorAll(".phase-view");
const consoleFooter = document.getElementById("compilerStatus");

const wait = ms => new Promise(r => setTimeout(r, ms));

// UI Tab Switching Logic
function switchTab(targetId) {
    tabs.forEach(t => t.classList.remove('active'));
    views.forEach(v => v.classList.remove('active'));
    
    document.querySelector(`.tab-phase[data-target="${targetId}"]`).classList.add('active');
    document.getElementById(targetId).classList.add('active');
}

// Allow manual tab clicks
tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        switchTab(tab.getAttribute('data-target'));
    });
});

btnStart.addEventListener("click", async () => {
    const src = sourceCode.value;
    btnStart.disabled = true;
    btnStart.innerHTML = "▶ Executing Pipeline...";
    consoleFooter.className = "console-footer running";
    consoleFooter.innerHTML = "[Compiler Engine] Warming up...";

    // Clear old state
    views.forEach(v => v.innerHTML = "");

    try {
        // Phase 1
        switchTab("p1");
        consoleFooter.innerHTML = "➜ Phase 1: Running Lexical Analyzer...";
        await wait(600);
        let lx = new Lexer(src); let tks = lx.tokenize();
        let htmlLex = `<div class="token-container">`;
        for(let t of tks) {
            if(t.type!==TkType.EOF && t.type!==TkType.NEWLINE) {
                let cls = "token-kw"; if(t.type === TkType.ID) cls = "token-id"; else if(t.type === TkType.NUMBER || t.type===TkType.FLOAT_NUMBER) cls="token-num"; else if(t.type!==TkType.INT_KW && t.type!==TkType.FLOAT_KW) cls="token-op";
                htmlLex += `<div class="token-pill ${cls}"><span class="token-type">${t.type}</span>${t.val}</div>`;
            }
        }
        htmlLex += `</div>`;
        document.getElementById("p1").innerHTML = htmlLex;

        // Phase 2
        switchTab("p2");
        consoleFooter.innerHTML = "➜ Phase 2: Generating Abstract Syntax Tree...";
        await wait(600);
        let ps = new Parser(tks); let ast = ps.parse();
        document.getElementById("p2").innerHTML = ast.html();

        // Phase 3
        switchTab("p3");
        consoleFooter.innerHTML = "➜ Phase 3: Enforcing Strict Semantics...";
        await wait(600);
        let sa = new SemanticAnalyzer(); sa.analyze(ast);
        document.getElementById("p3").innerHTML = sa.htmlSym() + ast.html();
        if(sa.hasWarning) {
            consoleFooter.innerHTML = "➜ Phase 3 matched with warnings.";
            await wait(400);
        }

        // Phase 4
        switchTab("p4");
        consoleFooter.innerHTML = "➜ Phase 4: Emitting Intermediate Three-Address Code...";
        await wait(600);
        let tg = new TACGen(); tg.gen(ast);
        document.getElementById("p4").innerHTML = tg.html();

        // Phase 5
        switchTab("p5");
        consoleFooter.innerHTML = "➜ Phase 5: Executing AST Constant Folding...";
        await wait(600);
        let opt = new Optimizer(); let oc = opt.opt(tg.c);
        let optHtml = opt.html(oc);
        if(oc.length === tg.c.length && oc.every(o=>!o.wasOpt)) optHtml = `<p style="color:#64748b;margin-bottom:12px">No folding optimizations possible for this sequence.</p>` + optHtml;
        document.getElementById("p5").innerHTML = optHtml;

        // Phase 6
        switchTab("p6");
        consoleFooter.innerHTML = "➜ Phase 6: Linking Target Assembly...";
        await wait(600);
        let cg = new CodeGen();
        document.getElementById("p6").innerHTML = cg.html(oc);

        // Success
        consoleFooter.className = "console-footer success";
        consoleFooter.innerHTML = sa.hasWarning ? "[Process Completed] Executed fully with runtime precision warnings." : "[Process Completed] Validated & successfully executed.";

    } catch (e) {
        consoleFooter.className = "console-footer error";
        consoleFooter.innerHTML = `[Process Halted] Compile Exception: ${e.message}`;
        // Automatically inject error into current active tab
        const activeView = document.querySelector('.phase-view.active');
        if(activeView) {
            activeView.innerHTML += `<div class="log-err"><br>❌ COMPILATION FATAL ERROR<br>${e.message}</div>`;
        }
    }
    
    btnStart.disabled = false;
    btnStart.innerHTML = "▶ Compile & Execute";
});
