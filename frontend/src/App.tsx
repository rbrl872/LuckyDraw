import { useState } from "react";
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { arcTestnet } from "./wagmi";
import { parseEther, formatEther } from "viem";
import { shortAddr } from "./utils";

const ADDR = (import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`) || "0x0000000000000000000000000000000000000000";
const ABI = [
  { name: "create", type: "function", stateMutability: "payable", inputs: [{ name: "prize", type: "string" }, { name: "ticketPrice", type: "uint256" }, { name: "maxTickets", type: "uint256" }, { name: "durationSeconds", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "buyTicket", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "draw", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getAll", type: "function", stateMutability: "view", inputs: [{ name: "count", type: "uint256" }], outputs: [{ name: "ids", type: "uint256[]" }, { name: "prizes", type: "string[]" }, { name: "prices", type: "uint256[]" }, { name: "sold", type: "uint256[]" }, { name: "max", type: "uint256[]" }, { name: "drawn", type: "bool[]" }, { name: "winners", type: "address[]" }, { name: "endsAt", type: "uint256[]" }] },
  { name: "total", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

const AC = "#f43f5e";
const DURATIONS = [{ label: "30 min", secs: 1800 }, { label: "1 hour", secs: 3600 }, { label: "6 hours", secs: 21600 }, { label: "1 day", secs: 86400 }];

export default function App() {
  const { isConnected } = useAccount();
  const [tab, setTab] = useState<"browse" | "create">("browse");
  const [prize, setPrize] = useState(""); const [ticketPrice, setTicketPrice] = useState("0.1"); const [maxTickets, setMaxTickets] = useState("10"); const [duration, setDuration] = useState(3600); const [prizePool, setPrizePool] = useState("0");
  const [done, setDone] = useState(false);
  const now = Math.floor(Date.now() / 1000);

  const { data: raffleData, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getAll", args: [BigInt(20)], query: { refetchInterval: 8000 } });
  const { data: total } = useReadContract({ address: ADDR, abi: ABI, functionName: "total" });
  const { data: hash, isPending, writeContract, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });
  if (isSuccess && !done) { setDone(true); refetch(); setPrize(""); setTimeout(() => setDone(false), 3000); }
  const isLoading = isPending || isConfirming;

  const ticketPriceBig = (() => { try { return parseEther(ticketPrice); } catch { return 0n; } })();
  const prizePoolBig = (() => { try { return parseEther(prizePool); } catch { return 0n; } })();

  // getAll returns a tuple of arrays
  const rd = raffleData as any;
  const ids: bigint[] = rd?.[0] ?? [];
  const prizes: string[] = rd?.[1] ?? [];
  const prices: bigint[] = rd?.[2] ?? [];
  const sold: bigint[] = rd?.[3] ?? [];
  const maxArr: bigint[] = rd?.[4] ?? [];
  const drawnArr: boolean[] = rd?.[5] ?? [];
  const winners: string[] = rd?.[6] ?? [];
  const endsAtArr: bigint[] = rd?.[7] ?? [];

  function timeLeft(endsAt: number): string {
    const diff = endsAt - now;
    if (diff <= 0) return "Ended";
    if (diff < 60) return `${diff}s`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
    return `${Math.floor(diff / 86400)}d`;
  }

  return (
    <div className="min-h-screen bg-[#080b14]">
      <header className="flex items-center justify-between px-6 py-4 border-b border-white/10 sticky top-0 z-50 bg-[#080b14]/80 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🎰</span>
          <span className="font-bold text-white text-lg">Lucky<span style={{ color: AC }}>Draw</span></span>
          <span className="hidden sm:block text-xs text-slate-500 bg-slate-800/60 px-2 py-0.5 rounded-full border border-slate-700">Arc Testnet</span>
        </div>
        <ConnectButton showBalance={false} chainStatus="icon" accountStatus="avatar" />
      </header>
      <main className="relative z-10 max-w-xl mx-auto px-4 py-8">
        <div className="text-center mb-6">
          <div className="text-6xl mb-4">🎰</div>
          <h1 className="text-4xl font-black text-white mb-3">Lucky<span style={{ color: AC }}>Draw</span></h1>
          <p className="text-slate-400 text-sm">Fair on-chain raffles. Buy a ticket. Win the pot. All provably random.</p>
          <div className="mt-3 inline-flex items-center gap-2 bg-slate-800/60 px-4 py-2 rounded-full border border-slate-700 text-slate-400 text-sm">{total?.toString() ?? "0"} raffles run</div>
        </div>

        <div className="flex bg-slate-900/60 rounded-xl p-1 mb-5 border border-white/8">
          {(["browse", "create"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${tab === t ? "text-white" : "text-slate-400 hover:text-white"}`} style={tab === t ? { background: AC } : {}}>
              {t === "browse" ? "🎰 Browse Raffles" : "✚ Create Raffle"}
            </button>
          ))}
        </div>

        {tab === "create" && (
          !isConnected ? <div className="text-center py-8 text-slate-500">Connect wallet to create a raffle</div> : (
            <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-5 mb-5">
              <h2 className="font-bold text-white mb-4">Create a Raffle</h2>
              <input value={prize} onChange={e => setPrize(e.target.value)} placeholder="Prize description *" className="w-full bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm outline-none mb-2" />
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Ticket Price (USDC)</label>
                  <input type="number" value={ticketPrice} onChange={e => setTicketPrice(e.target.value)} step="0.01" min="0" className="w-full bg-slate-800/60 border border-slate-700 rounded-xl px-3 py-2 text-white text-sm outline-none" />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Max Tickets (2–100)</label>
                  <input type="number" value={maxTickets} onChange={e => setMaxTickets(e.target.value)} step="1" min="2" max="100" className="w-full bg-slate-800/60 border border-slate-700 rounded-xl px-3 py-2 text-white text-sm outline-none" />
                </div>
              </div>
              <div className="mb-3">
                <label className="text-xs text-slate-400 block mb-1">Prize Pool (optional USDC to lock)</label>
                <input type="number" value={prizePool} onChange={e => setPrizePool(e.target.value)} step="0.1" min="0" className="w-full bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm outline-none" />
              </div>
              <div className="mb-4">
                <label className="text-xs text-slate-400 block mb-2">Duration</label>
                <div className="flex gap-2 flex-wrap">
                  {DURATIONS.map(d => (
                    <button key={d.secs} onClick={() => setDuration(d.secs)} className="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all" style={duration === d.secs ? { background: `${AC}30`, color: AC, borderColor: `${AC}60` } : { borderColor: "rgba(255,255,255,0.1)", color: "#64748b" }}>{d.label}</button>
                  ))}
                </div>
              </div>
              {done ? <div className="py-3 text-center rounded-xl font-bold text-sm" style={{ background: `${AC}20`, color: AC }}>🎰 Raffle created!</div>
                : <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "create", args: [prize, ticketPriceBig, BigInt(maxTickets || "2"), BigInt(duration)], value: prizePoolBig })} disabled={isLoading || !prize || parseInt(maxTickets) < 2} className="w-full py-3 rounded-xl font-bold text-sm text-white disabled:opacity-50" style={{ background: AC }}>{isLoading ? (isPending ? "Confirm..." : "Creating...") : "🎰 Create Raffle"}</button>}
              {error && <p className="mt-2 text-red-400 text-xs text-center">{error.message?.includes("User rejected") ? "Cancelled" : error.message?.slice(0, 80)}</p>}
            </div>
          )
        )}

        {tab === "browse" && (
          <div className="space-y-3">
            {ids.map((_: any, i: number) => {
              const id = ids[i]; const raffleEndsAt = Number(endsAtArr[i]); const isDrawn = drawnArr[i];
              const soldCount = Number(sold[i]); const maxCount = Number(maxArr[i]);
              const pct = maxCount > 0 ? (soldCount / maxCount) * 100 : 0;
              const canDraw = !isDrawn && (raffleEndsAt <= now || soldCount === maxCount) && soldCount > 0;
              return (
                <div key={i} className="bg-slate-900/60 border border-white/8 rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-white font-bold text-sm">{prizes[i]}</span>
                    <span className="text-xs shrink-0 text-slate-400">#{id.toString()}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    <div className="bg-slate-800/40 rounded-lg p-2 text-center">
                      <p className="text-white font-bold text-sm">{parseFloat(formatEther(prices[i])).toFixed(3)}</p>
                      <p className="text-slate-500 text-xs">USDC/ticket</p>
                    </div>
                    <div className="bg-slate-800/40 rounded-lg p-2 text-center">
                      <p className="text-white font-bold text-sm">{soldCount}/{maxCount}</p>
                      <p className="text-slate-500 text-xs">Tickets sold</p>
                    </div>
                    <div className="bg-slate-800/40 rounded-lg p-2 text-center">
                      <p className="font-bold text-sm" style={{ color: isDrawn ? "#64748b" : "#22c55e" }}>{isDrawn ? "Done" : timeLeft(raffleEndsAt)}</p>
                      <p className="text-slate-500 text-xs">{isDrawn ? "Status" : "Remaining"}</p>
                    </div>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-1 mb-2">
                    <div className="h-1 rounded-full transition-all" style={{ width: `${pct}%`, background: AC }} />
                  </div>
                  {isDrawn && winners[i] !== "0x0000000000000000000000000000000000000000" && (
                    <p className="text-xs mb-2" style={{ color: AC }}>🏆 Winner: {shortAddr(winners[i])}</p>
                  )}
                  <div className="flex gap-2">
                    {!isDrawn && raffleEndsAt > now && soldCount < maxCount && isConnected && (
                      <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "buyTicket", args: [id], value: prices[i] })} disabled={isLoading} className="flex-1 py-2 rounded-xl font-bold text-sm text-white disabled:opacity-50" style={{ background: AC }}>{isLoading ? "..." : `🎟 Buy Ticket (${parseFloat(formatEther(prices[i])).toFixed(3)} USDC)`}</button>
                    )}
                    {canDraw && isConnected && (
                      <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "draw", args: [id] })} disabled={isLoading} className="flex-1 py-2 rounded-xl font-bold text-sm text-white disabled:opacity-50" style={{ background: "#f59e0b" }}>{isLoading ? "..." : "🎲 Draw Winner"}</button>
                    )}
                  </div>
                </div>
              );
            })}
            {ids.length === 0 && <div className="text-center py-10 text-slate-500">No raffles yet — create the first one!</div>}
            {done && <p className="text-center text-xs" style={{ color: AC }}>✅ Action successful!</p>}
            {error && <p className="text-red-400 text-xs text-center">{error.message?.includes("User rejected") ? "Cancelled" : error.message?.slice(0, 80)}</p>}
          </div>
        )}
        <footer className="mt-10 text-center text-xs text-slate-600"><p>LuckyDraw · <a href={`https://testnet.arcscan.app/address/${ADDR}`} target="_blank" rel="noreferrer" className="hover:text-slate-400">{ADDR.slice(0,6)}...{ADDR.slice(-4)}</a> · Chain {arcTestnet.id}</p></footer>
      </main>
    </div>
  );
}
