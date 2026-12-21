function procCntInit(ntc,stc){
  const nu = Array(ntc).fill().map((_, i)=>(i+1)*stc);
  return `${nu}`;
} 
  function procCnt(text){
    const reg=/count\((\d+)(?:(?:\s+)?,(?:\s+)?(\d+)?)?\)/g;
    text = text.replace(reg, (March, num, step)=>{
      if(step===null)step=1;
      return procCntInit(parseInt(num), parseInt(step?step:1));
    })
    return text;
  }
  function procChe(text) {
  const reg = /length\((?:([^\)]+)|"([^"]*)"|'([^']*)')\)/g;
  text = text.replace(reg, (match, txt, txt2, txt3) => {
    const resTxt = txt || txt2 || txt3;
    return resTxt.length;
  })
  return text;
  }
function parseMath(expr) {
  const str = expr.replace(/\s+/g, '');
  let pos = 0;
  
  function parseExpr() {
    let left = parseTerm();
    while (pos < str.length && (str[pos] === '+' || str[pos] === '-')) {
      const op = str[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }
  
  function parseTerm() {
    let left = parsePower();
    while (pos < str.length && (str[pos] === '*' || str[pos] === '/')) {
      const op = str[pos++];
      const right = parsePower();
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }
  
  function parsePower() {
    let base = parseUnary();
    if (pos < str.length && str[pos] === '*' && str[pos + 1] === '*') {
      pos += 2;
      const exp = parseUnary(); // right-associative
      return Math.pow(base, exp);
    }
    return base;
  }
  
  function parseUnary() {
    if (str[pos] === '-') { pos++; return -parsePrimary(); }
    if (str[pos] === '+') { pos++; return parsePrimary(); }
    return parsePrimary();
  }
  
  function parsePrimary() {
    if (str[pos] === '(') {
      pos++; // skip '('
      const val = parseExpr();
      if (str[pos] !== ')') throw new Error('Missing closing )');
      pos++; // skip ')'
      return val;
    }
    
    const numMatch = str.slice(pos).match(/^[0-9]*\.?[0-9]+/);
    if (!numMatch) throw new Error(`Unexpected token at pos ${pos}: "${str[pos]}"`);
    pos += numMatch[0].length;
    return parseFloat(numMatch[0]);
  }
  
  const result = parseExpr();
  if (pos !== str.length) throw new Error(`Unexpected token: "${str[pos]}"`);
  return result;
}

function procNum(css) {
  const regex = /num\(([^\)]*)\)/g;

  return css.replace(regex, (match, expression) => {
    try {
      return parseMath(expression.replace(/</g, '(').replace(/>/g, ')'));
    } catch (e) {
      console.error('Invalid math expression:', expression);
      return expression;
    }
  });
}

const arraysExfscss = {}; //the global variable
const orderedxFscssRandom = {};

const exfMAX_DEPTH = 10; // Prevent infinite recursion
const defExfscss = {};

function extractBlock(css, startIndex) {
  let depth = 0;
  let i = startIndex;
  while (i < css.length) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}') depth--;
    if (depth === 0) break;
    i++;
  }
  return css.slice(startIndex, i + 1);
}

function parseConditionBlocks(block) {
  const blocks = [];
  // Adjusted regex to correctly capture the block content within curly braces
  const conditionRegex = /(if|el-if|el)\s*([^{}]*?)\s*\{([\s\S]*?)\}/g;
  let match;
  while ((match = conditionRegex.exec(block)) !== null) {
    blocks.push({
      type: match[1],
      condition: match[2].trim(),
      block: match[3].trim()
    });
  }
  return blocks;
}

function procExC(css) {
  css = css.replace(/\bempty(\s+)?\{\s*(\/\*([^\*\}]*)\*\/)\s*\}/gi, '');
  const regex = /exec\((_log|_error|_warn|_info),\s*(?:`([^`]*?)`|"([^"]*)"|'([^']*)'|([^)]*))\)/g;
  
  const methodMap = {
    _log: console.log,
    _error: console.error,
    _warn: console.warn,
    _info: console.info,
  };
  
  const cleanedCSS = css.replace(regex, (full, method, bQ, dQ, sQ, raw) => {
    const arg = bQ ?? dQ ?? sQ ?? raw;
    
    if (!methodMap[method]) {
      console.warn(`fscss[exec(console)]: Unsupported method: ${method}`);
      return '';
    }
    
    if (!arg) {
      console.warn(`fscss[exec(console)]: Empty argument for method: ${method}`);
      return '';
    }
    
    methodMap[method](arg);
    return '';
  });
  
  return cleanedCSS;
}

  function procEv(css) {
  const functionMap = {};
  const funcDefRegex = /@event\s+([\w-]+)\(([^)]*)\)\s*:?{/g;
  let funcMatch;
  let modifiedCSS = css;
  const removalRanges = [];

  // First pass: extract and mark function definitions
  while ((funcMatch = funcDefRegex.exec(css)) !== null) {
    const funcName = funcMatch[1];
    const argsStr = funcMatch[2];
    const blockStart = funcMatch.index + funcMatch[0].length - 1;

    if (blockStart >= css.length) {
      console.warn(`fscss[parsing] Warning: Unexpected end of CSS after @event ${funcName} definition.`);
      continue;
    }

    const fullBlock = extractBlock(css, blockStart);

    if (fullBlock.length === 0 || fullBlock[fullBlock.length - 1] !== '}') {
      console.warn(`fscss[parsing] Warning: Malformed block for @event '${funcName}'. Missing closing '}'.`);
      continue;
    }

    const fullFunc = css.slice(funcMatch.index, blockStart + fullBlock.length);

    const conditionBlocks = parseConditionBlocks(fullBlock);
    const args = argsStr.split(',').map(arg => arg.trim()).filter(arg => arg !== '');

    if (functionMap[funcName]) {
        console.warn(`fscss[definition] Warning: Duplicate @event definition for '${funcName}'. The last one will be used.`);
    }
    functionMap[funcName] = { args, conditionBlocks };

    removalRanges.push([funcMatch.index, blockStart + fullBlock.length]);
  }
  for (let i = removalRanges.length - 1; i >= 0; i--) {
    const [start, end] = removalRanges[i];
    modifiedCSS = modifiedCSS.slice(0, start) + modifiedCSS.slice(end);
  }
  modifiedCSS = modifiedCSS.replace(/@event\.([\w-]+)\(([^)]*)\)/g, (match, funcName, argValuesStr) => {
    const func = functionMap[funcName];
    if (!func) {
      console.warn(`fscss[call] Warning: @event function '${funcName}' not found during call.`);
      return match;
    }

    const context = {};
    const argValues = argValuesStr.split(',').map(v => v.trim()).filter(v => v !== '');

    if (argValues.length !== func.args.length) {
      console.warn(`fscss[call] Warning: Argument count mismatch for @event '${funcName}'. Expected ${func.args.length}, got ${argValues.length}.`);
    }

    func.args.forEach((argName, i) => {
      if (argValues[i] !== undefined) {
        context[argName] = argValues[i];
      } else {
        console.warn(`fscss[call] Warning: Missing value for argument '${argName}' in @event '${funcName}' call.`);
      }
    });

    let result = '';
    let matched = false;
    let elBlockFound = false;

    for (const block of func.conditionBlocks) {
      if (block.type === 'el') {
          if (elBlockFound) {
              console.warn(`fscss[logic] Warning: Multiple 'el' (else) blocks found in @event '${funcName}'. Only the first 'el' block will be considered.`);
          }
          elBlockFound = true;
      }

      if (matched && block.type !== 'el') {
          continue;
      }

      if (block.type === 'el') {
        if (!matched) {
          matched = true;
        } else {
            continue;
        }
      } else {
        const conditions = block.condition.split(',').map(c => c.trim()).filter(c => c !== '');
        if (conditions.length === 0) {
            console.warn(`fscss[logic] Warning: Empty condition in '${block.type}' block for @event '${funcName}'.`);
            matched = true;
        } else {
            matched = conditions.every(cond => {
                const comparisonMatch = cond.match(/^(\w+)\s*(==|!=|>=|<=|>|<)\s*([^]+)$/);
                if (comparisonMatch) {
                    const [, varName, operator, expected] = comparisonMatch;
                    if (!(varName in context)) {
                        console.warn(`fscss[logic] Warning: Condition variable '${varName}' not provided in @event '${funcName}' context. Treating as false.`);
                        return false;
                    }
                    const actual = context[varName];
                    
                    const numActual = isNaN(actual) ? actual : Number(actual);
                    const numExpected = isNaN(expected) ? expected : Number(expected);
                    switch (operator) {
                        case '==': return numActual == numExpected;
                        case '!=': return numActual != numExpected;
                        case '>': return numActual > numExpected;
                        case '<': return numActual < numExpected;
                        case '>=': return numActual >= numExpected;
                        case '<=': return numActual <= numExpected;
                        default: return false;
                    }
                } else {
                    const parts = cond.split(':').map(s => s.trim());
                    if (parts.length !== 2) {
                        console.warn(`fscss[logic] Warning: Malformed condition '${cond}' in @event '${funcName}'. Expected 'variable operator value' or 'variable:value'.`);
                        return false;
                    }
                    const [varName, expected] = parts;
                    if (!(varName in context)) {
                        console.warn(`fscss[logic] Warning: Condition variable '${varName}' not provided in @event '${funcName}' context. Treating as false.`);
                        return false;
                    }
                    return context[varName] === expected;
                }
            });
        }
      }

      if (matched) {
        const assignMatch = block.block.match(/(\w+)\s*(?:\:\s*([^;]*);?|\|([^\|]+)\|?)/);
        if (assignMatch && assignMatch[2]) {
          result = assignMatch[2].trim();
        } 
        else if (assignMatch && assignMatch[3]) {
          result = assignMatch[3].trim();
        }
        else {
          console.warn(`fscss[logic] Warning: No valid CSS property assignment found in matched block for @event '${funcName}'. Block content: '${block.block}'.`);
        }
        break;
      }
    }
    
    
    if (!result && func.conditionBlocks.length > 0 && !matched) {
        console.warn(`fscss[call] Warning: No condition matched for @event '${funcName}' with provided arguments. Returning original call string.`);
    } else if (!result && func.conditionBlocks.length === 0) {
        console.warn(`fscss[definition] Warning: @event '${funcName}' has no condition blocks defined. Returning original call string.`);
    }

    return result || match;
  });

  return modifiedCSS.trim();
}

async function initlibraries(css){
    const xfr = 'https://cdn.jsdelivr.net/gh/fscss-ttr/FSCSS@main/xf/styles/';
  css = css.replace(/exec\(_init\s+([\w\d\._—\-\%\*\+\@\&\$\=\:]+)(?:\/([\w\-]+))?\s*\)/g, (match, impName, impType)=>{
    impName = impName?.replace(/\:/g, '/');
    if(!impType){
    //`
      return `exec(${xfr+impName}.fscss)`;
    }
    return `exec(${xfr+impName}.${impType})`;
  });
  css = css.replace(/(\@import\((?:\s+)?(?:exec)?\((?:[\w\d\.\@\—\-_*\#\$\s\,]+)\)(?:\s+)?from(?:\s+)?)([\w\d\._—\-\%\*\:\+\@\&\$\=]+)(?:\/([\w\-]+))?(?:\s+)?\)/g, (match, state, impName, impType) => {
    impName = impName?.replace(/\:/g, '/');
  if (!impType) {
    return `${state}'${xfr+impName}.fscss')`;
  }
  return `${state}'${xfr+impName}.${impType}')`;
  }); 
   return css;
  }

function procVar(vcss) {
  const NAME = '[a-zA-Z0-9_-]+';
  const usageRegex = new RegExp(`\\$\\/?(${NAME})(!)?(?:\\s*\\|\\|\\s*([^\\n};]*))?`, 'g');
  const pureVar = new RegExp(`^\\$\\/?(${NAME})(!)?$`);

  function processSCSS(scssCode) {
    const globalVars = {};
    const blockVars = {};
    const processedLines = [];
    const lines = scssCode.split('\n');
    let inBlock = false;

    const lookup = (name) =>
      blockVars[name] !== undefined ? blockVars[name] : globalVars[name];

    // Resolves $var, $/var, and chains like $/a || $/b || literal
    function resolve(text) {
      return text.replace(usageRegex, (match, name, req, fb) => {
        let suffix = '';

        if (fb !== undefined) {
          // keep !important on whichever value wins
          let important = '';
          fb = fb.replace(/\s*!important\s*$/i, () => {
            important = ' !important';
            return '';
          });

          // give back unbalanced ")" so calc($/a || 4px) still works
          let extra = '';
          fb = fb.trimEnd();
          while (
            fb.endsWith(')') &&
            (fb.match(/\)/g) || []).length > (fb.match(/\(/g) || []).length
          ) {
            extra = ')' + extra;
            fb = fb.slice(0, -1).trimEnd();
          }
          suffix = extra + important;
        }

        const own = lookup(name);
        if (own !== undefined) {
          if (req && fb) {
            console.warn(`fscss[VFC]: Required variable "$/${name}!" should not have fallback (${fb})`);
          }
          return own + suffix;
        }

        if (fb === undefined) return match; // no fallback, leave as is

        const parts = fb.split('||').map((p) => p.trim());
        if (parts.some((p) => !p)) {
          console.warn(`fscss[VFC]: Empty fallback in -> ${match}`);
          return match;
        }

        for (const p of parts) {
          const m = p.match(pureVar);
          if (m) {
            const v = lookup(m[1]);
            if (v !== undefined) return v + suffix;
            continue; // not defined, try the next one
          }
          if (p.startsWith('$') && !m) {
            console.warn(`fscss[VFC]: Invalid variable syntax -> ${p}`);
          }
          return resolve(p) + suffix; // literal fallback (may contain vars)
        }

        // every var in the chain is missing, leave the first one raw
        return `$/${name}${req || ''}${suffix}`;
      });
    }

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i].trim();

      if (line.includes('{')) {
        inBlock = true;
        processedLines.push(line);
        continue;
      }

      if (line.includes('}')) {
        inBlock = false;
        for (const varName in blockVars) delete blockVars[varName];
        processedLines.push(line);
        continue;
      }

      const varMatch = line.match(/^\s*\$([a-zA-Z0-9_-]+)\s*:\s*([^;]+);/);

      if (varMatch) {
        const [, varName, varValue] = varMatch;
        const value = resolve(varValue.trim()); // declarations can use fallbacks too

        if (inBlock) {
          blockVars[varName] = value;
        } else {
          globalVars[varName] = value;
          processedLines.push(`$${varName}: ${value};`);
        }
        continue;
      }

      processedLines.push(resolve(line));
    }

    return {
      css: processedLines.join('\n'),
      getVariable: (varName) => globalVars[varName] || null,
    };
  }

  return processSCSS(vcss).css;
}

let defExdepth = 0;

function procDef(fscss) {
  
  const pRegex = /@define\s+([\w\_\-\—]+)\s*\(([^)]*)\)\s*\$?\{\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`|([^\}^\{]*?))\s*\}/g;
  
  // First, extract all @define blocks and store them in defExfscss. FIGSH-FSCSS 
  
  let processed = fscss.replace(pRegex,
    (match, name, paramsStr, body1, body2, body3, body4) => {
      const params = paramsStr.split(',').map(p =>p.trim()).filter(p =>p);
      const body = body1 ?? body2 ?? body3 ?? body4 ?? '';
      defExfscss[name] = { params, body };
      return ''; // Remove the define block from the output. FIGSH-FSCSS 
    }
  );
  
  // Now replace all @name(...) usages with their expanded bodies. FIGSH-FSCSS 
  
  processed = processed.replace(
    /@([\w\_\-\—]+)\s*\(([\s\S]*?)\)/g,
    (match, name, argsStr) => {
      const def = defExfscss[name];
      if (!def){
        return match;
      }// Leave unknown Def macros unchanged. FIGSH-FSCSS  
      
      const args = argsStr?.split(',').map(a => a.trim());
      if(args[0]==='') args[0] = undefined;
      let result = def.body;
     
      /* Replace each @use(param) with the corresponding argument. FIGSH-FSCSS */
      let xfVal = [];
      def.params.forEach((param, index) => {
         const df = def.params[index];
         if(df&&df.includes(':')){
         xfVal = df?.split(':')?.map(i=>i.trim()).filter(i=>i);
         } 
         
const dfv = xfVal[1]?xfVal[1]:'';

        const arg = args[index] !== (undefined) ? args[index] : dfv;
        const regex = new RegExp(`@use\\(\\s*${param.replace(/(\s+)?(\:(\s+)?.*)/g, '')}\\s*\\)`, 'g');
        result = result.replace(regex, arg);
      });
      
      return result;
    }
  );
  
  
  if (!pRegex.test(processed)||defExdepth >= 10) {
    for(let g=0;g<10;g++){
  processed = processed.replace(
    /@([\w\_\-\—]+)\s*\(([\s\S]*?)\)/g,
    (match, name, argsStr) => {
      const def = defExfscss[name];
      if (!def){
        return match;
      }// Leave unknown Def macros unchanged. FIGSH-FSCSS  
      
      const args = argsStr?.split(',').map(a => a.trim());
      if(args[0]==='') args[0] = undefined;
      let result = def.body;
     
      /* Replace each @use(param) with the corresponding argument. FIGSH-FSCSS */
      let xfVal = [];
      def.params.forEach((param, index) => {
         const df = def.params[index];
         if(df&&df.includes(':')){
         xfVal = df?.split(':')?.map(i=>i.trim()).filter(i=>i);
         } 
         
const dfv = xfVal[1]?xfVal[1]:'';

        const arg = args[index] !== (undefined) ? args[index] : dfv;
        const regex = new RegExp(`@use\\(\\s*${param.replace(/(\s+)?(\:(\s+)?.*)/g, '')}\\s*\\)`, 'g');
        result = result.replace(regex, arg);
      });
      
      return result;
    }
  );
   }
  return processed;
}
 defExdepth++;
 
 return procDef(processed);
}

function procExt(css) {
  let extractedVariables = {};
  let tempCSS = css;

  // Step 1: Process string literals
  tempCSS = tempCSS.replace(/("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)*')/g, function(fullMatch) {
    let quote = fullMatch[0];
    let content = fullMatch.slice(1, -1);
    const directiveRegex = /@ext\((?:\s+)?(-?\d+)(?:\s+)?,(?:\s+)?(\d+)(?:\s+)?:\s*([^)]+)(?:\s+)?\)/g;
    let match;
    let directivesToProcess = [];

    while ((match = directiveRegex.exec(content)) !== null) {
      directivesToProcess.push({
        fullMatch: match[0],
        start: parseInt(match[1]),
        length: parseInt(match[2]),
        varName: match[3].trim(),
        index: match.index
      });
    }

    for (let i = directivesToProcess.length - 1; i >= 0; i--) {
      let d = directivesToProcess[i];
      let s = d.start < 0 ? content.length + d.start : d.start;
      s = Math.max(0, s);
      let extracted = content.substring(s, s + d.length);

      if (s + d.length > content.length || s < 0) {
        console.warn(`fscss:[@ext]Warning: @ext directive for variable '${d.varName}' in string literal specifies an out-of-bounds range. Extraction may be incomplete or incorrect.`);
      }

      if (extractedVariables[d.varName] !== undefined) {
        console.warn(`fscss:[@ext]Warning: Duplicate variable name '${d.varName}' found in string literal. The last extracted value will be used.`);
      }
      extractedVariables[d.varName] = extracted;

      // Remove @ext from content
      content = content.slice(0, d.index) + content.slice(d.index + d.fullMatch.length);
    }

    return quote + content + quote;
  });

  // Step 2: Outside strings
  tempCSS = tempCSS.replace(/([#.\w-]+)\s*@ext\((?:\s+)?(-?\d+)(?:\s+)?,(?:\s+)?(\d+)(?:\s+)?:\s*([^)]+)(?:\s+)?\)/g, function(match, token, start, len, varName) {
    start = parseInt(start);
    len = parseInt(len);
    varName = varName.trim();
    let s = start < 0 ? token.length + start : start;
    s = Math.max(0, s);
    let extracted = token.substring(s, s + len);

    if (s + len > token.length || s < 0) {
      console.warn(`fscss:[@ext]Warning: @ext directive for variable '${varName}' on token '${token}' specifies an out-of-bounds range. Extraction may be incomplete or incorrect.`);
    }

    if (extractedVariables[varName] !== undefined) {
      console.warn(`fscss:[@ext]Warning: Duplicate variable name '${varName}' found outside string literals. The last extracted value will be used.`);
    }
    extractedVariables[varName] = extracted;
    return token;
  });

  // Step 3: Replace @ext.varName references
  tempCSS = tempCSS.replace(/@ext\.(\w+)\!?/g, function(match, varName) {
    if (extractedVariables[varName] === undefined) {
      console.warn(`fscss:[@ext]Warning: Reference to undefined variable '@ext.${varName}'. It will not be replaced.`);
      return match;
    }
    return extractedVariables[varName];
  });

  return tempCSS;
}

function procRan(input) {
  return input.replace(/@random\(\[([^\]]+)\](?:, *ordered)?\)/g, (match, valuesStr) => {
    const isOrdered = /, *ordered\)/.test(match);
    const values = valuesStr.split(',').map(v => v.trim());
    
    if (values.length === 0) {
      console.warn("fscss[@random] Warning: Empty array provided for @random. Returning empty string.");
      return '';
    }
    
    if (isOrdered) {
      // Create consistent key for value sequences
      const sequenceKey = values.join(':');
      
      if (!orderedxFscssRandom[sequenceKey]) {
        orderedxFscssRandom[sequenceKey] = {
          values,
          index: 0,
        };
        console.warn(`fscss[@random] Warning: New ordered sequence created for [${valuesStr}].`);
      }
      
      const store = orderedxFscssRandom[sequenceKey];
      const val = store.values[store.index % store.values.length];
      
      if (store.index >= store.values.length && store.index % store.values.length === 0) {
        console.warn(`fscss[@random] Warning: Ordered sequence [${valuesStr}] is looping back to the beginning.`);
      }
      
      store.index++;
      return val;
    } else {
      // Regular random selection
      const randIndex = Math.floor(Math.random() * values.length);
      return values[randIndex];
    }
  });
}


function testContent(content = "") {
  if (/@arr\.([\w\-_—0-9]+)(?:\!\s*\+\s*\[([^\]]+)?\])/g.test(content) || /@arr\.([\w\-_—0-9]+)(?:\!\s*\-\s*\[([\d\w\-_—\s]+)?\])/g.test(content) || /@arr\.([\w\-_—0-9]+)(?:\!\s*\.(length|last|reverse|first|list|indices|randint|segment|sum|unique|sort|shuffle|min|max))/g.test(content) || /([^\{\}]+)\{\s*([^}]*@arr\.([\w\-_—0-9]+)\[\][^}]*)\s*\}/g.test(content) || /@arr\.([\w\-_—0-9]+)\[(\d+)\]/g.test(content) || (/@arr\.([\w\-_—0-9]+)(?:!\s*\.unit)(?:\(([^)]*)\))/g).test(content) || (/@arr\.([\w\-_—0-9]+)(?:!\s*\.prefix)(?:\(([^)]*)\))/g).test(content) || /@arr\.([\w\-_—0-9]+)(?:!\s*\.surround)(?:\(([^)]+)\))/g.test(content) || /@arr\.([\w\-_—0-9]+)(?:!\s*\.join)?(?:\(([^)]*)\))/g.test(content) || /@arr\.([\w\-_—0-9]+)(!)?/g.test(content)){
    let arrname = content.replace(/@arr\.([\w\-_—0-9]+)/g, (dec, name) => {
        const isarr = arraysExfscss[name];
        if (isarr){
          return name;
        }
        return undefined;
      })
      if(!arrname) return content;
      return procArr(content);
      }
    return content;
  }


function procArr(input) {
  // 1. Parse array declarations
  const arrayDeclarationRegex = /@arr\(?\s*([\w\-_—0-9]+)\)?\[([^\]]+)\]\)?/g;
  let match;
  while ((match = arrayDeclarationRegex.exec(input)) !== null) {
    const arrayName = match[1];
    const arrayValues = procCnt(testContent(match[2]))?.replace(/([\[\]]+)/g,'')?.split(',').map(item => item.trim());
    arraysExfscss[arrayName] = arrayValues;
  }
  
  let output = input;
  
  output = output.replace(/@arr\.([\w\-_—0-9]+)(?:\!\s*\+\s*\[([^\]]+)?\])/g, (match, arrName, newArr) => {
  const arr = arraysExfscss[arrName];
  if (!arr) {
    console.warn(`fscss[@arr] Warning: Array '${arrName}' not found.`);
    return match;
  }
  if (!newArr) {
  console.warn(
    `[FSCSS Warning] @arr push failed → Invalid or empty value at "${match}"`
  );
  return match;
  }
  newArr = testContent(newArr);
  newItems = newArr.split(',').map(item => item.trim());
  arraysExfscss[arrName].push(...newItems);
  return "";
})

output = output.replace(/@arr\.([\w\-_—0-9]+)(?:\!\s*\-\s*\[([\d\w\-_—\!\.\(\)\@\$\%\*\+\/\'\"\s]+)?\])/g, (match, arrName, ind) => {
  const arr = arraysExfscss[arrName];
  if (!arr) {
    console.warn(`fscss[@arr] Warning: Array '${arrName}' not found.`);
    return match;
  }
  ind=testContent(ind);
  ind = Number(ind?.trim());
  if (!ind||ind<1||!Number(ind)) {
  console.warn(
    `[FSCSS Warning] @arr splice failed → Invalid or empty index at "${match}"`
  );
  return match;
  }
  if(ind>arr.length){
    console.warn(
  `[FSCSS Warning] @arr → @arr.${arrName}[${ind}] is undefined at "${match}"`);
  return "";
  }
  ind = (ind-1);
  arr.splice(ind,1);
  return "";
})


output = output.replace(/@arr\.([\w\-_—0-9]+)(?:\!\s*\.(length|last|reverse|first|list|indices|randint|segment|sum|unique|sort|shuffle|min|max))/g, (match, arrName, obj) => {
  const arr = arraysExfscss[arrName];
  if (!arr) {
    console.warn(`fscss[@arr] Warning: Array '${arrName}' not found.`);
    return match;
  }
  if(obj){
  if (obj==="length") {
    return arr.length;
  }
  if(obj==="first"){
    return arr[0];
  }
  if (obj==="last") {
    return arr.at(-1);
  }
  if (obj==="indices") {
    return Array(arr.length).fill().map((_, i)=>(i+1)*1);
  }
  if (obj==="list") {
    return arr.join(',');
  }
  if (obj==="reverse") {
    return arr.toReversed().join(',');
  }
  if (obj==="randint") {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  if(obj==="segment") {
    return arr.map(u => `[${u}]`).join('')
  }
  if (obj === "unique") {
  return [...new Set(arr)].join(',');
  }
  if (obj === "sort") {
  return arr.slice().sort().join(',');
  }
if (obj === "shuffle") {
  return arr.slice().sort(() => Math.random() - 0.5).join(',');
}
if (obj === "sum") {
  return arr.reduce((a, b) => a + Number(b), 0);
}
if (obj === "min") {
  return Math.min(...arr.map(Number));
}
if (obj === "max") {
  return Math.max(...arr.map(Number));
}
  } 
})

  // 2. Process loops using @arr.name[]
  output = output.replace(/([^\{\}]+)\{\s*([^}]*@arr\.([\w\-_—0-9]+)\[\][^}]*)\s*\}/g,
    (fullMatch, selector, content, arrayName) => {
      const arr = arraysExfscss[arrayName];
      if (!arr) {
        console.warn(`fscss[@arr] Warning: Array '${arrayName}' not found for loop processing.`);
        return fullMatch;
      }
      
      return arr.map((value, index) => {
        const sel = selector.replace(new RegExp(`@arr\\.${arrayName}\\[\\]`, 'g'), index + 1);
        const body = content.replace(new RegExp(`@arr\\.${arrayName}\\[\\]`, 'g'), value);
        return `${sel.trim()} {\n  ${body.trim()}\n}`;
      }).join('\n');
    });
  
  // 3. Specific array access: @arr.name[index]
  output = output.replace(/@arr\.([\w\-_—0-9]+)\[(\d+)\]/g,
    (fullMatch, arrayName, index) => {
      const idx = parseInt(index) - 1;
      const arr = arraysExfscss[arrayName];
      if (!arr) {
        console.warn(`fscss[@arr] Warning: Array '${arrayName}' not found.`);
        return fullMatch;
      }
      return arr[idx] !== undefined ? arr[idx] : fullMatch;
    });
  
  output = output.replace(/@arr\.([\w\-_—0-9]+)(?:!\s*\.unit)(?:\(([^)]*)\))/g,
    (fullMatch, arrayName, pl) => {
      const arr = arraysExfscss[arrayName];
      if (!arr) {
        console.warn(`fscss[@arr] Warning: Array '${arrayName}' not found for direct access.`);
        return fullMatch;
      }
      pl=testContent(pl);
      const sep = (pl !== undefined && pl !== "") ? pl : ' ';
      return arr.map(u=>`${u+sep}`).join(',');
    });
   
   output = output.replace(/@arr\.([\w\-_—0-9]+)(?:!\s*\.prefix)(?:\(([^)]*)\))/g,
    (fullMatch, arrayName, pl) => {
      const arr = arraysExfscss[arrayName];
      if (!arr) {
        console.warn(`fscss[@arr] Warning: Array '${arrayName}' not found for direct access.`);
        return fullMatch;
      }
      pl = testContent(pl);
      const sep = (pl !== undefined && pl !== "") ? pl : ' ';
      return arr.map(u=>`${sep+u}`).join(',');
    });
   
   
   
     output = output.replace(/@arr\.([\w\-_—0-9]+)(?:!\s*\.surround)(?:\(([^)]+)\))/g,
    (fullMatch, arrayName, sur) => {
      const arr = arraysExfscss[arrayName];
      if (!arr) {
        console.warn(`fscss[@arr] Warning: Array '${arrayName}' not found for direct access.`);
        return fullMatch;
      }
      if(!sur||sur===undefined||sur===""||!sur.includes(",")){
        console.warn(
    `[FSCSS Warning] @arr surround failed → Invalid or empty value at "${fullMatch}"`);
    return fullMatch;
      }
      sur = testContent(sur);
      let surArr = sur.split(',');
      return arr.map(u=>`${surArr[0]+u+surArr.at(-1)}`).join(' ');
    });
   
   
  // 4. Direct array access: @arr.name or @arr.name(separator)
  output = output.replace(/@arr\.([\w\-_—0-9]+)(?:!\s*\.join)?(?:\(([^)]*)\))/g,
    (fullMatch, arrayName, separator) => {
      const arr = arraysExfscss[arrayName];
      if (!arr) {
        console.warn(`fscss[@arr] Warning: Array '${arrayName}' not found for direct access.`);
        return fullMatch;
      }
      separator=testContent(separator);
      const sep = (separator !== undefined && separator !== "") ? separator : ' ';
      return arr.join(sep);
    });
    output = output.replace(/@arr\.([\w\-_—0-9]+)(!)?/g, (match, arrName, fos)=>{
        const arr = arraysExfscss[arrName];
      if (!arr) {
        console.warn(`fscss[@arr] Warning: Array '${arrName}' not found for direct access.`);
        return match;
      }
      if(fos){
        return match;
      }
      return `[${arr.join(',')}]`;
    })
  // Clean up array declarations
  return output
    .replace(arrayDeclarationRegex, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}


function procFun(code) {
  const variables = {};
  const funRegex = /@fun\(([\w\-\_\—0-9]+)\)\s*\{([\s\S]*?)\}\s*/g;

  function parseStyle(styleStr) {
    const props = {};
    const lines = styleStr.split(';');
    for (let line of lines) {
      line = line.trim();
      if (!line) continue;
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) {
        console.warn(`fscss[@fun] Invalid style line (missing colon): "${line}"`);
        continue;
      }
      const prop = line.substring(0, colonIdx).trim();
      const value = line.substring(colonIdx + 1).trim();
      if (prop) {
        props[prop] = value;
      } else {
        console.warn(`fscss[@fun] Empty property name in line: "${line}"`);
      }
    }
    return props;
  }

  
  let funMatch;
  while ((funMatch = funRegex.exec(code)) !== null) {
    const varName = funMatch[1];
    const rawStyles = funMatch[2].trim();
    if (variables[varName]) {
      console.warn(`fscss[@fun] Duplicate @fun variable declaration: "${varName}". The last one will overwrite previous declarations.`);
    }
    variables[varName] = {
      raw: rawStyles,
      props: parseStyle(rawStyles)
    };
  }

  let processedCode = code;

  // Handle value extraction (e.g., @fun.varname2.bg.value)
  processedCode = processedCode.replace(/@fun\.([\w\-\_\—0-9]+)\.([\w\-\_\—0-9]+)\.value\!?/g, (match, varName, prop) => {
    if (variables[varName] && variables[varName].props[prop]) {
      return variables[varName].props[prop];
    } else {
      console.warn(`fscss[@fun] Value extraction failed for "@fun.${varName}.${prop}.value". Variable or property not found.`);
    }
    return match;
  });

  // Handle single property rule (e.g., @fun.varname2.background)
  processedCode = processedCode.replace(/@fun\.([\w\-\_\—0-9]+)\.([\w\-\_\—0-9]+)\!?/g, (match, varName, prop) => {
    if (variables[varName] && variables[varName].props[prop]) {
      return `${prop}: ${variables[varName].props[prop]};`;
    } else {
      console.warn(`fscss[@fun] Single property rule failed for "@fun.${varName}.${prop}". Variable or property not found.`);
    }
    return match;
  });

  // Handle full variable block (e.g., @fun.varname2)
  processedCode = processedCode.replace(/@fun\.([\w\-\_\—0-9]+)(?=[\s;}])\!?/g, (match, varName) => {
    if (variables[varName]) {
      return variables[varName].raw;
    } else {
      console.warn(`[@fun] Full variable block replacement failed for "@fun.${varName}". Variable not found.`);
    }
    return match;
  });

  // Clean up code
  processedCode = processedCode.replace(funRegex, '');
  processedCode = processedCode.replace(/^\s*[\r\n]/gm, '');
  processedCode = processedCode.trim();

  return processedCode;
}



function procFunObj(code) {
  const variables = {};
  const funRegex = /@obj\s+([\w\-\_\—0-9]+)\s*\{([\s\S]*?)\}\s*/g;

  function parseStyle(styleStr) {
    const props = {};
    const lines = styleStr.split(';');
    for (let line of lines) {
      line = line.trim();
      if (!line) continue;
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) {
        console.warn(`fscss[@obj] Invalid style line (missing colon): "${line}"`);
        continue;
      }
      const prop = line.substring(0, colonIdx).trim();
      const value = line.substring(colonIdx + 1).trim();
      if (prop) {
        props[prop] = value;
      } else {
        console.warn(`fscss[@obj] Empty property name in line: "${line}"`);
      }
    }
    return props;
  }

  
  let funMatch;
  while ((funMatch = funRegex.exec(code)) !== null) {
    const varName = funMatch[1];
    const rawStyles = funMatch[2].trim();
    if (variables[varName]) {
      console.warn(`fscss[@obj] Duplicate @obj variable declaration: "${varName}". The last one will overwrite previous declarations.`);
    }
    variables[varName] = {
      raw: rawStyles,
      props: parseStyle(rawStyles)
    };
  }

  let processedCode = code;

  // Handle value extraction (e.g., @fun.varname2.bg.value)
  processedCode = processedCode.replace(/@obj\.([\w\-\_\—0-9]+)\.([\w\-\_\—0-9]+)\.value\!?/g, (match, varName, prop) => {
    if (variables[varName] && variables[varName].props[prop]) {
      return variables[varName].props[prop];
    } else {
      console.warn(`fscss[@obj] Value extraction failed for "@obj.${varName}.${prop}.value". Variable or property not found.`);
    }
    return match;
  });

  // Handle single property rule (e.g., @fun.varname2.background)
  processedCode = processedCode.replace(/@obj\.([\w\-\_\—0-9]+)\.([\w\-\_\—0-9]+)\!?/g, (match, varName, prop) => {
    if (variables[varName] && variables[varName].props[prop]) {
      return `${prop}: ${variables[varName].props[prop]};`;
    } else {
      console.warn(`fscss[@obj] Single property rule failed for "@obj.${varName}.${prop}". Variable or property not found.`);
    }
    return match;
  });

  // Handle full variable block (e.g., @fun.varname2)
  processedCode = processedCode.replace(/@obj\.([\w\-\_\—0-9]+)(?=[\s;}])\!?/g, (match, varName) => {
    if (variables[varName]) {
      return variables[varName].raw;
    } else {
      console.warn(`[@obj] Full variable block replacement failed for "@obj.${varName}". Variable not found.`);
    }
    return match;
  });

  // Clean up code
  processedCode = processedCode.replace(funRegex, '');
  processedCode = processedCode.replace(/^\s*[\r\n]/gm, '');
  processedCode = processedCode.trim();

  return processedCode;
}
// Extracts values using copy() and creates CSS custom properties
function flattenNestedCSS(css, options = {}) {
  const {
    preserveComments = false,
    indent = '  ',
    validate = true,
    errorHandler = (msg) => console.warn(msg),
  } = options;

  // Remove comments unless preserved
  if (!preserveComments) {
    css = css.replace(/\/\*[\s\S]*?\*\//g, '').trim();
  }

  function isValidSelector(selector) {
    // Allow modern CSS features (:has(), > selector, etc.)
    return selector && selector.trim() !== '' && 
           !/[^a-zA-Z0-9\-_@*.\#:,\s>&~+()\[\]'"]|\/\//.test(selector);
  }

  function isValidProperty(prop) {
    const [name, ...rest] = prop.split(':').map(s => s.trim());
    return !validate || /^(--|[\w-]+)$/.test(name);
  }

  function parseBlock(css, start, parentSelector = '') {
    let output = '';
    let pos = start;
    const stack = [];
    let current = '';
    let inString = false;
    let quote = null;
    let depth = 0;

    while (pos < css.length) {
      const char = css[pos];
      
      if (char === '\\' && inString) {
        current += char;
        pos++;
        if (pos < css.length) {
          current += css[pos];
        }
        pos++;
        continue;
      }
      
      if ((char === '"' || char === "'") && !inString) {
        inString = true;
        quote = char;
        current += char;
      } else if (char === quote && inString) {
        inString = false;
        quote = null;
        current += char;
      } else if (char === '{' && !inString) {
        if (depth === 0) {
          const selector = current.trim();
          current = '';
          stack.push({ selector, parent: parentSelector });
        } else {
          current += char;
        }
        depth++;
      } else if (char === '}' && !inString) {
        depth--;
        if (depth === 0) {
          const block = stack.pop();
          if (!block) continue;
          
          let fullSelector = '';
          if (block.selector.includes('&')) {
            fullSelector = block.selector.replace(/&/g, block.parent);
          } else {
            fullSelector = block.parent ? `${block.parent} ${block.selector}` : block.selector;
          }
          
          // Parse nested content
          const nested = parseNestedContent(current, fullSelector);
          
          if (nested.properties.length > 0 || nested.keyframes.length > 0) {
            output += `${fullSelector} {\n`;
            if (nested.properties.length > 0) {
              output += indent + nested.properties.join(`;\n${indent}`) + ';\n';
            }
            output += nested.keyframes.join('\n');
            output += '}\n\n';
          }
          
          output += nested.nestedBlocks;
          current = '';
        } else {
          current += char;
        }
      } else if (char === '@' && !inString && depth === 0) {
        // Handle at-rules at root level
        const atRuleEnd = findAtRuleEnd(css, pos);
        if (atRuleEnd === -1) break;
        
        output += css.substring(pos, atRuleEnd).trim() + '\n\n';
        pos = atRuleEnd;
        continue;
      } else {
        current += char;
      }
      
      pos++;
    }

    return { output, pos };
  }

  function findAtRuleEnd(css, start) {
    let depth = 0;
    let inString = false;
    let quote = null;
    let pos = start;
    
    while (pos < css.length) {
      const char = css[pos];
      
      if (char === '\\' && inString) {
        pos += 2;
        continue;
      }
      
      if ((char === '"' || char === "'") && !inString) {
        inString = true;
        quote = char;
      } else if (char === quote && inString) {
        inString = false;
        quote = null;
      } else if (char === '{' && !inString) {
        depth++;
      } else if (char === '}' && !inString) {
        depth--;
        if (depth === 0) {
          return pos + 1;
        }
      }
      
      pos++;
    }
    
    return -1;
  }

  function parseNestedContent(content, parentSelector) {
    const result = {
      properties: [],
      nestedBlocks: '',
      keyframes: []
    };
    
    let current = '';
    let inString = false;
    let quote = null;
    let depth = 0;
    let pos = 0;
    
    while (pos < content.length) {
      const char = content[pos];
      
      if (char === '\\' && inString) {
        current += char;
        pos++;
        if (pos < content.length) {
          current += content[pos];
        }
        pos++;
        continue;
      }
      
      if ((char === '"' || char === "'") && !inString) {
        inString = true;
        quote = char;
        current += char;
      } else if (char === quote && inString) {
        inString = false;
        quote = null;
        current += char;
      } else if (char === '{' && !inString) {
        depth++;
        current += char;
      } else if (char === '}' && !inString) {
        depth--;
        current += char;
        if (depth === 0) {
          // Found a complete nested block
          const block = parseBlock(current, 0, parentSelector).output;
          result.nestedBlocks += block;
          current = '';
        }
      } else if (char === ';' && !inString && depth === 0) {
        // Property handling
        const prop = current.trim();
        if (prop) {
          if (isValidProperty(prop)) {
            result.properties.push(prop);
          } else if (validate) {
            errorHandler(`Invalid property: ${prop}`);
          }
        }
        current = '';
      } else if (char === '@' && !inString && depth === 0) {
        // Handle keyframes inside blocks
        const atEnd = findAtRuleEnd(content, pos);
        if (atEnd === -1) break;
        
        const atContent = content.substring(pos, atEnd);
        result.keyframes.push(atContent.trim());
        pos = atEnd;
        current = '';
        continue;
      } else {
        current += char;
      }
      
      pos++;
    }
    
    // Handle trailing property
    const lastProp = current.trim();
    if (lastProp && depth === 0) {
      if (isValidProperty(lastProp)) {
        result.properties.push(lastProp);
      } else if (validate) {
        errorHandler(`Invalid property: ${lastProp}`);
      }
    }
    
    return result;
  }

  const result = parseBlock(css, 0);
  return result.output;
}
function procP(text) {
  return text.replace(/%(\d+)\(([^[]+)\[\s*([^\]]+)\]\)/g, (match, number, properties, value) => {
    const propList = properties.split(',').map(p => p.trim());
    if (propList.length != number) {
      console.warn(`Number of properties ${propList.length} does not match %${number}`);
      return match;
    }
    return propList.map(prop => `${prop}${value}`).join("");
  });
}

function transformCssValues(css) {
  const customProperties = new Set();
  const copyRegex = /(:\s*)(["']?)(.*?)(["']?)\s*copy\(([-]?\d+),\s*([^\;^\)^\(^,^ ]*)\)/g;
  
  const transformedCss = css.replace(copyRegex, (match, prefix, quote1, value, quote2, lengthStr, variableName) => {
    const length = parseInt(lengthStr);
    const sanitizedVar = variableName.replace(/[^a-zA-Z0-9_-]/g, '');
    let extractedValue = '';

    if (length >= 0) {
      extractedValue = value.substring(0, length);
    } else {
      extractedValue = value.substring(value.length + length);
    }

    customProperties.add(`--${sanitizedVar}:${extractedValue};`);
    return `${prefix}${quote1}${value}${quote2}`;
  });

  // Append custom properties to :root if any were created
  if (customProperties.size > 0) {
    const rootBlock = `:root{${Array.from(customProperties).join('\n')}\n}`;
    return transformedCss + `\n${rootBlock}`;
  }
  return transformedCss;
}

// Repeats a string while handling quotes
function repeatString(str, count) {
  return str.replace(/^['"]|['"]$/g, '').repeat(Math.max(0, parseInt(count)));
}

// Processes recursive CSS patterns (re() function)
function replaceRe(css) {
  // Enhanced regex to capture re() declarations with flexibility
 const reRegex = /(?:store|str|re)\(\s*([^:,]+)\s*[,:]\s*(?:`([^`]*?)`|"([^"]*)"|'([^']*)')\s*\)/gi;
  const variableMap = new Map();
  
  // Step 1: Remove re() declarations and store variable-value mappings
  let cleanedCss = css.replace(reRegex, (match, variable, btValue, dqValue, sqValue) => {
    const value = btValue || dqValue || sqValue;
    variable = variable.trim();
    variableMap.set(variable, value);
    return ''; // Completely remove the re() call
  });

  // If no variables found, return cleaned CSS
  if (variableMap.size === 0) return cleanedCss;

  // Step 2: Replace variables throughout the CSS
  let changed;
  let iterations = 0;
  const maxIterations = 100;
  let current = cleanedCss;
  
  do {
    changed = false;
    for (const [variable, value] of variableMap.entries()) {
      // Use word boundaries to avoid partial replacements
      const varRegex = new RegExp(`\\b${escapeRegExp(variable)}\\b`, 'g');
      const newCss = current.replace(varRegex, value);
      
      if (newCss !== current) {
        changed = true;
        current = newCss;
      }
    }
    iterations++;
  } while (changed && iterations < maxIterations);

  if (iterations >= maxIterations) {
    console.warn('Maximum iterations reached. Possible circular dependency.');
  }

  return current;
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}|[\]\\]/g, '\\$&');
}

/* Variable fallback chain */
function vfc(fscss){
  fscss = fscss.replace(
  /([\w-]+:\s*)(\$\/?[\w-]+!?)(\s*\|\|\s*([^\n\};]+))?/g,
  (match, pr, variable, fallbackPart, fallback) => {
    
    // Invalid variable format
    if (!/^\$\/[\w-]+!?$/.test(variable)) {
      return match;
    }
    
    //  Required variable but has fallback
    if (variable.endsWith("!") && fallback) {
      console.warn(`fscss[VFC]: Required variable "${variable}" should not have fallback (${fallback})`);
    }
    
    //  Fallback starts with ||
    if (fallbackPart && !fallback?.trim()) {
      console.warn(`fscss[VFC]: Empty fallback in -> ${match}`);
      return match;
    }
    
    //  Invalid fallback variable syntax
    if (fallback?.includes("$/") && !/^\$\/[\w-]+!?$/.test(fallback.trim())) {
      console.warn(`fscss[VFC]: Invalid fallback variable syntax -> ${fallback}`);
    }
    
    // Compile logic
    if (fallback) {
      return `${pr}${fallback.trim()};${pr}${variable}`;
    }
    
    return `${pr}${variable}`;
  })
  return fscss;
}

// ---------- Helper: similarity (Dice coefficient) ----------
function getSimilarity(str1, str2) {
  if (str1 === str2) return 1.0;
  const a = str1.toLowerCase().replace(/\s+/g, ' ').trim().split(' ');
  const b = str2.toLowerCase().replace(/\s+/g, ' ').trim().split(' ');
  if (a.length === 0 || b.length === 0) return 0;
  const intersection = a.filter(word => b.includes(word)).length;
  const total = a.length + b.length;
  return (2 * intersection) / total;
}

// ---------- Helper: reject regex shapes prone to catastrophic backtracking ----------
function isRegexSourceSafe(source) {
  const NESTED_QUANTIFIER = /\([^()]*[+*][^()]*\)[+*]/; // e.g. (a+)+
  const REPEATED_ALTERNATION = /\([^()]*\|[^()]*\)[+*]{2,}/; // e.g. (a|b)++
  if (NESTED_QUANTIFIER.test(source)) return false;
  if (REPEATED_ALTERNATION.test(source)) return false;
  if (source.length > 300) return false; // sanity cap, not a real limit on intent
  return true;
}

function compileSafeRegExp(source) {
  if (!isRegexSourceSafe(source)) {
    throw new Error(`fscss[@match()] regex rejected as unsafe: ${source}`);
  }
  try {
    return new RegExp(source);
  } catch (err) {
    throw new Error(`fscss[@match()] regex is invalid: ${source} (${err.message})`);
  }
}

// ---------- Helper: pull every @match(...) call out of a css template ----------
// Uses a balanced-paren scan (not a regex) because the regex source inside
// @match(...) can itself contain capture groups, e.g. @match(name:\s(\w+)\s),
// which a naive /@match\(([^)]*)\)/ would truncate at the first inner ")".
function extractMatchCalls(cssTemplate) {
  const marker = '@match(';
  const calls = [];
  let searchFrom = 0;
  
  while (true) {
    const start = cssTemplate.indexOf(marker, searchFrom);
    if (start === -1) break;
    
    let i = start + marker.length;
    let depth = 0;
    let source = '';
    let closed = false;
    
    while (i < cssTemplate.length) {
      const ch = cssTemplate[i];
      
      // preserve escaped pairs untouched: \( \) \d \w \s \b etc.
      if (ch === '\\' && i + 1 < cssTemplate.length) {
        source += ch + cssTemplate[i + 1];
        i += 2;
        continue;
      }
      
      if (ch === '(') {
        depth++;
        source += ch;
        i++;
        continue;
      }
      
      if (ch === ')') {
        if (depth === 0) {
          closed = true;
          i++; // consume @match(...)'s own closing paren
          break;
        }
        depth--;
        source += ch;
        i++;
        continue;
      }
      
      source += ch;
      i++;
    }
    
    if (!closed) {
      throw new Error(
        `fscss[@match] Unclosed @match( in pattern CSS near: "${cssTemplate.slice(start, start + 40)}..."`
      );
    }
    
    calls.push({ start, end: i, regexSource: source });
    searchFrom = i;
  }
  
  return calls;
}

// ---------- Resolve every @match(regex) in a css template against the ----------
// ---------- phrase that triggered the pattern match                    ----------
// Picks the first defined capturing group; falls back to the full match
// if the regex has no groups (or none of them captured, as with a bare
// alternation like (#\d+)|color:\s(\w+) where only one side fires).
function resolveMatches(cssTemplate, phraseText, { strict = false } = {}) {
  const calls = extractMatchCalls(cssTemplate);
  if (calls.length === 0) return cssTemplate;
  
  let result = cssTemplate;
  // replace back-to-front so earlier indices stay valid after each splice
  for (let i = calls.length - 1; i >= 0; i--) {
    const { start, end, regexSource } = calls[i];
    const regex = compileSafeRegExp(regexSource);
    const match = regex.exec(phraseText);
    
    let value = '';
    if (match) {
      const group = match.slice(1).find(g => g !== undefined);
      value = group !== undefined ? group : match[0];
    } else if (strict) {
      throw new Error(`fscss[@match] @match(${regexSource}) found no match in "${phraseText}"`);
    }
    
    result = result.slice(0, start) + value + result.slice(end);
  }
  
  return result;
}

const patterns = [];

// ---------- Main processor ----------
function processNLPCSS(code, options = {}) {
  const { strictMatches = false } = options;
  
  // patterns is local to each call, not module-scoped, so repeated
  /* calls to processNLPCSS don't accumulate patterns from earlier runs.
  const patterns = []; */
  
  const patternRegex = /pattern\s*\(\s*(?:([\d.]+)\s*:\s*)?(["'`])([\s\S]*?)\2\s*,?\s*(["'`])([\s\S]*?)\4\s*\)\s*;?/g;
  
  let processedCode = code.replace(patternRegex, (full, threshold, _q1, description, _q2, css) => {
    patterns.push({
      threshold: threshold ? parseFloat(threshold) : 1,
      description: description.trim().replace(/\s+/g, ' '),
      css: css.trim()
    });
    return '';
  });
  
  if (patterns.length === 0) return processedCode;
  
  const outLines = processedCode.split('\n').map(line => {
    const trimmed = line.trim();
    if (!trimmed) return line;
    if (/[{};]/.test(trimmed)) return line; // real CSS block/statement, leave alone
    
    let best = null;
    let bestScore = 0;
    for (const p of patterns) {
      const score = getSimilarity(trimmed, p.description);
      if (score >= p.threshold && score > bestScore) {
        best = p;
        bestScore = score;
      }
    }
    if (!best) return line; // no confident match, leave untouched
    
    // Run @match(regex) inside the matched pattern's CSS against the
    // actual phrase the user wrote, not against the pattern's description.
    const resolvedCss = resolveMatches(best.css, trimmed, { strict: strictMatches });
    
    const indent = line.match(/^\s*/)[0];
    return resolvedCss
      .split('\n')
      .map((l, i) => (i === 0 ? indent + l : l))
      .join('\n');
  });
  
  return outLines.join('\n');
}


function procInline(css){
  const regex = /\binline\(\s*(?:"([^"]+)"|'([^']+)'|`([^`]+)`|([^\)]+))\s*\)/g;
  css = css.replace(regex, (m, m1, m2, m3, m4)=>{
    const content = (m1||m2||m3||m4||'');
    const contentReg = /[^\}\{\;]*{(?:[{\s]*)([^\}]*)(?:[{\s]*)}/g;
  return content.replace(contentReg, "$1").replace(/\n\n/g, "\n").replace(/[\{\}]/g, '');
  });
  return css;
}


// Applies all FSCSS transformations to CSS content
function applyFscssTransformations(css) {
    // Handle mx/mxs padding shorthands
    css = css.replace(/(?:mxs|\$p)\((([^\,]*)\,)?(([^\,]*)\,)?(([^\,]*)\,)?(([^\,]*)\,)?(([^\,]*)\,)?(([^\,]*)\,\s*)?("([^"]*)"|'([^']*)')\)/gi, '$2:$14$15;$4:$14$15;$6:$14$15;$8:$14$15;$10:$14$15;$12:$14$15;')
    .replace(/(?:mx|\$m)\((([^\,]*)\,)?(([^\,]*)\,)?(([^\,]*)\,)?(([^\,]*)\,)?(([^\,]*)\,)?(([^\,]*)\,\s*)?("([^"]*)"|'([^']*)')\)/gi, '$2$14$15$4$14$15$6$14$15$8$14$15$10$14$15$12$14$15')
    
    // Handle string repetition (rpt)
    .replace(/rpt\((\d+)\,\s*("([^"]*)"|'([^']*)')\)/gi, (match, count, quotedStr) => repeatString(quotedStr, count))
    
    // Process CSS variable declarations and references
    .replace(/\$(([\_\-\d\w]+)\:(\"[^\"]*\"|\'[^\']*\'|[^\;]*)\;)/gi, ':root{--$1}')
    .replace(/\$([^\!\s]+)!/gi, 'var(--$1)')
    .replace(/\$([\w\-\_\d]+)/gi, 'var(--$1)')
    
    // Handle vendor prefix expansion
  .replace(/\-\*\-(([^\:]+)\:(\"[^\"]*\"|\'[^\']*\'|[^\;]*)\;)/gi, '-webkit-$1-moz-$1-ms-$1-o-$1')
  // Process list-based shorthands (%i, %6-%1)
  .replace(/%i\((([^\,\[\]]*)\,)?(([^\,\[\]]*)\,)?(([^\,\[\]]*)\,)?(([^\,\[\]]*)\,)?(([^\,\[\]]*)\,)?(([^\,\[\]]*)\,)?(([^\,\]\[]*)\,)?(([^\,\]\[]*)\,)?(([^\,\[\]]*))?\s*\[([^\]\[]*)\]\)/gi, '$2$21$4$21$6$21$8$21$10$21$12$21$14$21$16$21$18$21$20$21')
    .replace(/%6\((([^\,\[\]]*)\,)?(([^\,\[\]]*)\,)?(([^\,\[\]]*)\,)?(([^\,\]\[]*)\,)?(([^\,\]\[]*)\,)?(([^\,\[\]]*))?\s*\[([^\]\[]*)\]\)/gi, '$2$13$4$13$6$13$8$13$10$13$12$13')
    .replace(/%5\((([^\,\[\]]*)\,)?(([^\,\[\]]*)\,)?(([^\,\[\]]*)\,)?(([^\,\]\[]*)\,)?(([^\,\]\[]*))?\s*\[([^\]\[]*)\]\)/gi, '$2$11$4$11$6$11$8$11$10$11')
    .replace(/%4\((([^\,\[\]]*)\,)?(([^\,\[\]]*)\,)?(([^\,\[\]]*)\,)?(([^\,\[\]]*))?\s*\[([^\]\[]*)\]\)/gi, '$2$9$4$9$6$9$8$9')
    .replace(/%3\((([^\,\[\]]*)\,)?(([^\,\[\]]*)\,)?(([^\,\[\]]*))?\s*\[([^\]\[]*)\]\)/gi, '$2$7$4$7$6$7')
    .replace(/%2\((([^\,\[\]]*)\,)?(([^\,\]\[]*))?\s*\[([^\]\[]*)\]\)/gi, '$2$5$4$5')
    .replace(/%1\((([^\,\]\[]*))?\s*\[([^\]\[]*)\]\)/gi, '$2$3');
  css = procP(css);
    css = css.replace(/\$\(\s*@keyframes\s*(\S+)\)/gi, '$1{animation-name:$1;}@keyframes $1')
    .replace(/\$\(\s*(\@[\w\-\*]*)\s*([^\{\}\,&]*)(\s*,\s*[^\{\}&]*)?&?(\[([^\{\}]*)\])?\s*\)/gi, '$2$3{animation:$2 $5;}$1 $2')
    
    // Process property references
    .replace(/\$\(\s*--([^\{\}]*)\)/gi, '$1')
    .replace(/\$\(([^\:]*):\s*([^\)\:]*)\)/gi, '[$1=\'$2\']')
    
    // Handle grouping syntax (g)
    .replace(/g\(([^"'\s]*)\,\s*(("([^"]*)"|'([^']*)')\,\s*)?("([^"]*)"|'([^']*)')\s*\)/gi, '$1 $4$5$1 $7$8')
    .replace(/\$\(([^\:]*):\s*([^\)\:]*)\)/gi, '[$1=\'$2\']')
    .replace(/\$\(([^\:^\)]*)\)/gi, '[$1]');
  return css;
}

// Seeded PRNG so the same range always gives the same colors
function hashSeed(...nums) {
  let h = 2166136261;
  for (const n of nums) {
    h ^= Math.floor(n * 1000) + 0x9e3779b9;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  const b = (x) => Math.round(x * 255).toString(16).padStart(2, "0");
  return `#${b(f(0))}${b(f(8))}${b(f(4))}`.toUpperCase();
}

// Number -> hue. The color follows the actual value.
const hueOf = (v) => 210 + v * 0.9;

// Step positions (0..1). "even" = uniform, otherwise uneven gaps.
function stepPositions(count, rng, uneven) {
  if (count === 1) return [0.5];
  if (!uneven) return Array.from({ length: count }, (_, i) => i / (count - 1));
  const gaps = Array.from({ length: count - 1 }, () => 0.35 + rng());
  const total = gaps.reduce((a, b) => a + b, 0);
  let acc = 0;
  return [0, ...gaps.map((g) => (acc += g / total))];
}

/**
 * mode: "even"   -> smooth, uniform steps (seeded)
 *       "jitter" -> uneven steps + slight sat/light variation (seeded, repeatable)
 *       "random" -> same as jitter but truly random every call
 */
function rangeToPalette(start, end, count, mode = "even") {
  if (count <= 0) return [];
  const min = Math.min(start, end);
  const max = Math.max(start, end);
  const span = max - min;

  const rng = mode === "random" ? Math.random : mulberry32(hashSeed(min, max, count));
  const uneven = mode !== "even";

  // wide range = wide hue sweep, narrow range = tonal palette
  const h1 = hueOf(min);
  const sweep = Math.min(span * 0.9, 300);
  const baseSat = 55 + (hashSeed(min, max) % 25); // 55-79, unique per range

  return stepPositions(count, rng, uneven).map((t) => {
    const hue = h1 + t * sweep;
    const sat = baseSat + (uneven ? (rng() - 0.5) * 16 : 0);
    const light = 30 + t * 42 + (uneven ? (rng() - 0.5) * 8 : 0);
    return hslToHex(hue, sat, light);
  });
}

function processHex(text) {
  // hex(a - b, count) or hex(a - b, count, mode)
  const pattern =
    /hex\(\s*(-?\d+)\s*(?:-|\s)\s*(-?\d+)\s*,\s*(\d+)(?:\s*,\s*(even|jitter|random))?\s*\)/g;

  return text.replace(pattern, (_, a, b, c, mode) =>
    rangeToPalette(Number(a), Number(b), Math.max(0, Number(c)), mode || "even").join(", ")
  );
}


function encodeSvgUri(svg) {
  svg = svg
    .trim()
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><");

  // data URIs need xmlns or the SVG won't render
  if (!/xmlns\s*=/.test(svg)) {
    svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  const encoded = svg
    // % first in the same pass, so nothing is double-encoded
    .replace(/[%#<>{}\[\]|\\^`"']/g, (c) =>
      "%" + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")
    )
    // non-ASCII (text, symbols) becomes UTF-8 percent escapes
    .replace(/[^\x00-\x7F]/g, (c) => encodeURIComponent(c));

  return "data:image/svg+xml," + encoded;
}

function processUri(text) {
  return text.replace(/uri\(\s*(?:`([^\`]*?)`|"([^\"]*?)"|'([^\']*?)')\s*\)/g, (_, s1, s2, s3) =>{ 
    const svg = (s1 ?? s2 ?? s3 ?? "");
    return encodeSvgUri(svg)
  });
}


function execObj(css){
  return css.replace(/exec\.obj\.block\([^\)\n]*\)\;?/g, "");
}

    export { initlibraries, 
    replaceRe, procExt, procVar,procFun, procFunObj, procArr, procEv, procRan, transformCssValues, procNum, vfc, processNLPCSS, getSimilarity, resolveMatches, extractMatchCalls, applyFscssTransformations,procExC, procCnt, procDef, procChe, procInline, processHex, processUri, execObj
    } 
    
