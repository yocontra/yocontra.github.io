import { Buffer } from 'node:buffer'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { build, spawn, write } from 'bun'
import { buildWorker } from '../../scripts/build-worker.ts'
import { hangTimeout } from '../timeout.ts'

const CLEANUP_RESERVE_MS = 10_000
const DEFAULT_BUDGET_MS = 120_000

/** Stream phase evidence while retaining bounded tails; stop only this detached fixture group. */
async function execute(args: string[], phase: string, deadline: number): Promise<string> {
  const child = spawn(args, { stdin: 'ignore', stdout: 'pipe', stderr: 'pipe', detached: true })
  process.stderr.write(`[production ${phase} pid=${child.pid}] started\n`)
  const stop = () => {
    if (child.exitCode !== null) {
      return
    }
    try {
      process.kill(-child.pid, 'SIGKILL')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ESRCH') {
        throw error
      }
    }
  }
  const readers = [child.stdout.getReader(), child.stderr.getReader()]
  const tails = ['', '']
  const read = async (index: number) => {
    const reader = readers[index]
    if (!reader) {
      throw new Error('Missing fixture pipe')
    }
    const decoder = new TextDecoder()
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) {
          return
        }
        const text = decoder.decode(value, { stream: true })
        tails[index] = ((tails[index] ?? '') + text).slice(-256_000)
        process.stderr.write(text)
      }
    } finally {
      reader.releaseLock()
    }
  }
  let timedOut = false
  const watchdog = setTimeout(
    () => {
      timedOut = true
      process.stderr.write(`[production ${phase}] fixture deadline reached; stopping owned group\n`)
      stop()
      for (const reader of readers) {
        void reader.cancel().catch((error: unknown) => {
          process.stderr.write(`[production ${phase}] pipe cancel: ${String(error)}\n`)
        })
      }
    },
    Math.max(1, deadline - Date.now()),
  )
  try {
    const [, , code] = await Promise.all([read(0), read(1), child.exited])
    if (timedOut || code !== 0) {
      throw new Error(
        `${phase}: ${timedOut ? 'fixture deadline' : `exit ${code}`}\n${tails.map((tail) => tail.slice(-16_000)).join('\n')}`,
      )
    }
    return tails[0] ?? ''
  } finally {
    clearTimeout(watchdog)
    stop()
    // The process-group watchdog leaves ten seconds before Bun's unchanged outer hang limit.
    await child.exited
  }
}

interface RunnerScriptInputs {
  root: string
  compiled: string
  entry: string
  wasm: string[]
  packetCode: string
  bodyJs: string
}

function buildRunnerScript(inputs: RunnerScriptInputs): string {
  const { root, compiled, entry, wasm, packetCode, bodyJs } = inputs
  return `
    import {Miniflare,convertV4MiniflareOptions} from ${JSON.stringify(join(root, 'node_modules/miniflare/dist/src/index.js'))};
    import fs from 'node:fs';
    delete globalThis.WebSocket;
    const {Client}=await import(${JSON.stringify(join(root, 'node_modules/@colyseus/sdk/build/index.mjs'))});
    const {batchInputs}=await import('data:text/javascript;base64,'+${JSON.stringify(Buffer.from(packetCode).toString('base64'))});
    const modules=${JSON.stringify(wasm)}.map(name=>({type:'CompiledWasm',path:${JSON.stringify(root)}+'/'+name,contents:fs.readFileSync(${JSON.stringify(compiled)}+'/'+name)}));
    modules.unshift({type:'ESModule',path:${JSON.stringify(join(root, 'production-worker.js'))},contents:${JSON.stringify(entry)}});
    const durableObjects=Object.fromEntries(Object.entries({DUELS:'DuelSession',MATCHMAKER:'Matchmaker',DUEL_ROOMS:'DuelRoom',LOBBY_DIR:'LobbyDirectory',LOBBIES:'Lobby',DAILY_SESSIONS:'DailySession',SETTLEMENT:'SettlementProbe'}).map(([key,className])=>[key,{className,useSQLite:true}]));
    const mf=new Miniflare(convertV4MiniflareOptions({modules,compatibilityDate:'2026-10-01',compatibilityFlags:['nodejs_compat'],durableObjects,d1Databases:{DB:'native-production'},bindings:{AUTH_SECRET:'fixture-native-production-secret',ALLOWED_ORIGINS:'http://127.0.0.1:4390',RP_ID:'localhost',TURNSTILE_SECRET:'fixture-provider-key',DISABLE_VOICE:'true'},outboundService:async request=>request.url.startsWith('https://challenges.cloudflare.com/turnstile/')?Response.json({success:true}):fetch(request)}));
    let room,other;
    const started=Date.now();let currentPhase='startup';
    const phase=(name,state)=>{currentPhase=name;console.log('PHASE:'+JSON.stringify({name,elapsedMs:Date.now()-started,...(state===undefined?{}:{state})}))};
    const waitFor=async(read,done,label,limit=60000)=>{phase(label,{limitMs:limit});const start=Date.now();let value,lastReport=0;do{value=await read();if(done(value)){phase(label+' complete',value);return value}if(Date.now()-lastReport>=5000){console.log('WAIT:'+JSON.stringify({phase:currentPhase,elapsedMs:Date.now()-start,value}));lastReport=Date.now()}await new Promise(resolve=>setTimeout(resolve,100))}while(Date.now()-start<limit);throw new Error(label+': '+JSON.stringify(value))};
    const json=async url=>await(await fetch(url)).json();
    try{
      phase('Miniflare ready');const base=(await mf.ready).origin;phase('database migrations');
      const db=await mf.getD1Database('DB');
      for(const name of fs.readdirSync(${JSON.stringify(join(root, 'api/migrations'))}).filter(name=>name.endsWith('.sql')).sort()){
        const sql=fs.readFileSync(${JSON.stringify(join(root, 'api/migrations'))}+'/'+name,'utf8').replace(/^\\s*--.*$/gmu,'');
        const statements=sql.split(/;\\s*$/mu).map(value=>value.trim()).filter(Boolean);
        await db.batch(statements.map(sql=>db.prepare(sql)));
      }
      const result = await (async () => {
        ${bodyJs}
      })();
      console.log('RESULT:'+JSON.stringify(result));
      phase('result emitted before cleanup');
    }catch(error){console.error('FAILURE:'+JSON.stringify({phase:currentPhase,elapsedMs:Date.now()-started,error:String(error)}));throw error}finally{
      const socketState=target=>target?{leaveCode:target.leaveCode??null,isOpen:target.connection?.isOpen??null,reconnecting:target.reconnection?.isReconnecting??null,leaving:target.leaving??null}:null;
      phase('cleanup start',{room:socketState(room),other:socketState(other)});
      const bounded=async(name,work)=>{let timer;phase(name);try{return await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(name+' exceeded 5000ms')),5000)})])}finally{clearTimeout(timer)}};
      const closing=Promise.allSettled([room,other].filter(Boolean).map(async(target,index)=>{phase('SDK leave start',{index,...socketState(target)});const code=await target.leave();phase('SDK leave complete',{index,code,...socketState(target)});return code}));
      try{await bounded('Miniflare dispose',mf.dispose())}finally{
        const leaves=await bounded('SDK leaves settle',closing);phase('cleanup complete',{leaves,room:socketState(room),other:socketState(other)});
        const failure=leaves.find(value=>value.status==='rejected');if(failure)throw failure.reason;
      }
    }
  `
}

/** Builds the production test worker and runs a Miniflare scenario in an isolated Node process. */
export async function runProductionScenario<T>(
  phase: string,
  bodyJs: string,
  budgetMs = hangTimeout(DEFAULT_BUDGET_MS),
): Promise<T> {
  const deadline = Date.now() + budgetMs - CLEANUP_RESERVE_MS
  const root = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), `out-west-production-${phase}-`))
  try {
    const compiled = join(directory, 'compiled')
    await buildWorker('api/test/production-worker.ts', compiled)
    const entry = await readFile(join(compiled, 'production-worker.js'), 'utf8')
    const wasm = (await readdir(compiled)).filter((name) => name.endsWith('.wasm'))
    const packets = await build({
      entrypoints: [fileURLToPath(import.meta.resolve('colyseus-cloudflare/client'))],
      target: 'node',
    })
    const packetModule = packets.outputs[0]
    if (!packetModule) {
      throw new Error('Packet module missing')
    }
    const packetCode = await packetModule.text()
    const script = buildRunnerScript({ root, compiled, entry, wasm, packetCode, bodyJs })
    const scriptPath = join(directory, 'run.mjs')
    await write(scriptPath, script)
    const stdout = await execute(['node', scriptPath], phase, deadline)
    const line = stdout.split('\n').find((value) => value.startsWith('RESULT:'))
    if (!line) {
      throw new Error(stdout)
    }
    return JSON.parse(line.slice(7)) as T
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
