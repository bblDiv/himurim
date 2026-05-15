const { useState, useEffect, useRef, useCallback, createContext, useContext } = window.React;

const RANKS = [
  { name: "Diamond", threshold: 20000000, color: "#B9F2FF" },
  { name: "Emerald", threshold: 5000000, color: "#50C878" },
  { name: "Ruby", threshold: 1000000, color: "#E0115F" },
  { name: "Platinum", threshold: 250000, color: "#E5E4E2" },
  { name: "Gold", threshold: 50000, color: "#FFD700" },
  { name: "Silver", threshold: 10000, color: "#C0C0C0" },
  { name: "Bronze", threshold: 0, color: "#CD7F32" }
];

const getRank = (bal) => RANKS.find(r => bal >= r.threshold) || RANKS[RANKS.length - 1];

const GameContext = createContext();

const UI_ICONS = {
  heart: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="#E0115F" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`
};

const BankruptModal = ({ onReset }) => (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
        <div className="bg-gray-900 border border-red-500 p-8 rounded-xl text-center max-w-sm">
            <h2 className="text-3xl font-bold text-red-500 mb-4">TOTAL BANKRUPTCY</h2>
            <p className="text-gray-300 mb-6">You have lost all your lives. Your balance has been reset to $1,000, and you have been demoted back to Bronze.</p>
            <button onClick={onReset} className="px-6 py-2 bg-red-600 hover:bg-red-700 rounded font-bold text-white transition">Accept Fate</button>
        </div>
    </div>
);


// ------------ Snake Mines Game ------------
const SnakeMines = () => {
    const { balance, updateBalance, setGame } = useContext(GameContext);
    const [wager, setWager] = useState(100);
    const [difficulty, setDifficulty] = useState({ name: 'Medium', mineProb: 0.25, mult: 1.5 });
    const diffMap = [
        { name: 'Low', mineProb: 0.10, mult: 1.1 },
        { name: 'Medium', mineProb: 0.25, mult: 1.5 },
        { name: 'High', mineProb: 0.45, mult: 3.0 },
        { name: 'Extreme', mineProb: 0.60, mult: 10.0 }
    ];

    const [gameState, setGameState] = useState('setup');
    const [bank, setBank] = useState(0);
    
    // Grid Setup
    const gridSize = 20;
    const [snake, setSnake] = useState([[10, 10]]);
    const [dir, setDir] = useState([0, -1]);
    const [blocks, setBlocks] = useState([]); // {x, y, type: '?' }

    // Use refs for tick loop to avoid stale closures
    const snakeRef = useRef(snake);
    const dirRef = useRef(dir);
    const blocksRef = useRef(blocks);

    useEffect(() => { snakeRef.current = snake; }, [snake]);
    useEffect(() => { dirRef.current = dir; }, [dir]);
    useEffect(() => { blocksRef.current = blocks; }, [blocks]);

    // Handle Keyboard
    useEffect(() => {
        if (gameState !== 'playing') return;
        const hd = (e) => {
            switch(e.key) {
                case 'w': case 'ArrowUp': if(dirRef.current[1] !== 1) setDir([0, -1]); break;
                case 's': case 'ArrowDown': if(dirRef.current[1] !== -1) setDir([0, 1]); break;
                case 'a': case 'ArrowLeft': if(dirRef.current[0] !== 1) setDir([-1, 0]); break;
                case 'd': case 'ArrowRight': if(dirRef.current[0] !== -1) setDir([1, 0]); break;
                case ' ': // Cashout
                    cashOut();
                    break;
            }
        };
        window.addEventListener('keydown', hd);
        return () => window.removeEventListener('keydown', hd);
    }, [gameState]);

    const cashOut = () => {
        setGameState('ended');
        updateBalance(bank);
    };

    const generateBlock = () => {
        let empty = false;
        let rx, ry;
        while (!empty) {
            rx = Math.floor(Math.random() * gridSize);
            ry = Math.floor(Math.random() * gridSize);
            empty = !snakeRef.current.some(s => s[0] === rx && s[1] === ry);
        }
        const isMine = Math.random() < difficulty.mineProb;
        setBlocks([...blocksRef.current, { x: rx, y: ry, isMine }]);
    };

    const startGame = () => {
        if (wager > balance || wager <= 0) return alert("Invalid Wager");
        updateBalance(-wager); // Take wager upfront
        setBank(wager); // Bank starts at wager
        setSnake([[10, 10]]);
        setDir([0, -1]);
        setBlocks([]);
        setGameState('playing');
        
        // Spawn initial blocks
        generateBlock();
        generateBlock();
    };

    useEffect(() => {
        if (gameState !== 'playing') return;
        const tick = setInterval(() => {
            let head = [...snakeRef.current[0]];
            head[0] += dirRef.current[0];
            head[1] += dirRef.current[1];
            
            // Death walls
            if (head[0] < 0 || head[0] >= gridSize || head[1] < 0 || head[1] >= gridSize) {
                return die();
            }
            // Death self
            if (snakeRef.current.some(s => s[0]===head[0] && s[1]===head[1])) {
                return die();
            }

            let newSnake = [head, ...snakeRef.current];
            
            // Check block collision
            const hitIdx = blocksRef.current.findIndex(b => b.x === head[0] && b.y === head[1]);
            if (hitIdx >= 0) {
                const blk = blocksRef.current[hitIdx];
                if (blk.isMine) {
                    return die();
                } else {
                    // Apple!
                    setBank(prev => prev * difficulty.mult);
                    setBlocks(blocksRef.current.filter((_, i) => i !== hitIdx));
                    generateBlock();
                    generateBlock();
                }
            } else {
                newSnake.pop(); // Not growing
            }
            
            setSnake(newSnake);
        }, 150);
        return () => clearInterval(tick);
    }, [gameState]);

    const die = () => {
        setGameState('ended');
        setBank(0); // Total loss
    };

    return (
        <div className="w-full max-w-4xl mx-auto flex flex-col items-center">
            <h2 className="text-4xl font-bold mb-4 uppercase tracking-widest rank-text text-center">Snake Mines</h2>
            
            {gameState === 'setup' && (
                <div className="flex space-x-4 mb-4 items-end flex-wrap gap-y-4">
                    <div className="flex flex-col">
                        <label className="text-xs text-gray-400 mb-1">Wager ($)</label>
                        <input type="number" className="bg-gray-800 p-2 rounded border border-gray-600 focus:outline-none" value={wager} onChange={e=>setWager(Number(e.target.value))} />
                    </div>
                    <div className="flex flex-col">
                        <label className="text-xs text-gray-400 mb-1">Difficulty</label>
                        <select className="bg-gray-800 p-2 rounded border border-gray-600 focus:outline-none" onChange={(e) => setDifficulty(diffMap.find(d => d.name === e.target.value))}>
                            {diffMap.map(d => <option key={d.name} value={d.name}>{d.name} (x{d.mult})</option>)}
                        </select>
                    </div>
                    <button onClick={startGame} className="bg-green-600 hover:bg-green-500 px-6 py-2 rounded font-bold h-[42px]">START SNAKE</button>
                    <button onClick={() => setGame(null)} className="text-gray-400 font-bold ml-4">Back</button>
                </div>
            )}
            
            <div className="w-full flex justify-between mb-2 px-4 rank-text font-mono text-xl">
               <div>BANK: ${bank.toFixed(2)}</div>
               {gameState === 'playing' && <div className="text-sm text-gray-400 mt-1">Press SPACEBAR to Cash Out</div>}
            </div>

            <div className="relative border-4 rank-border rounded-lg bg-gray-950 shadow-inner" style={{ width: '400px', height: '400px'}}>
                {gameState === 'playing' && (
                    <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${gridSize}, 1fr)`}}>
                        {Array.from({length: gridSize*gridSize}).map((_, i) => {
                            const x = i % gridSize;
                            const y = Math.floor(i / gridSize);
                            const isSnake = snake.some(s => s[0] === x && s[1] === y);
                            const isHead = snake[0][0] === x && snake[0][1] === y;
                            const isBlock = blocks.find(b => b.x === x && b.y === y);
                            
                            let cellBg = 'bg-transparent';
                            if (isSnake) cellBg = isHead ? 'bg-white' : 'bg-gray-400';
                            if (isBlock) cellBg = 'bg-yellow-400 rounded-sm';

                            return (
                                <div key={i} className={`w-full h-full pb-[100%] relative`}>
                                    <div className={`absolute inset-0 ${cellBg} border border-gray-900/10`}>
                                        {isBlock && <span className="absolute inset-0 flex items-center justify-center text-xs text-black font-bold">?</span>}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}

                {gameState === 'ended' && (
                    <div className="absolute inset-0 bg-black flex flex-col items-center justify-center">
                        <h3 className={`text-4xl font-bold mb-4 ${bank > 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {bank > 0 ? `CASHED OUT $${bank.toFixed(2)}` : 'YOU DIED'}
                        </h3>
                        <div className="flex space-x-4">
                            <button onClick={()=>setGameState('setup')} className="bg-blue-600 px-6 py-3 rounded font-bold hover:bg-blue-500">Play Again</button>
                            <button onClick={()=>setGame(null)} className="bg-gray-600 px-6 py-3 rounded font-bold hover:bg-gray-500">Hub</button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

// ------------ Peg Drop (Plinko) ------------
const PegDrop = () => {
    const { balance, updateBalance, setGame } = useContext(GameContext);
    const sceneRef = useRef(null);
    const engineRef = useRef(null);
    
    useEffect(() => {
        const Engine = Matter.Engine,
              Render = Matter.Render,
              Runner = Matter.Runner,
              Bodies = Matter.Bodies,
              Composite = Matter.Composite;

        const engine = Engine.create();
        engineRef.current = engine;
        
        const render = Render.create({
            element: sceneRef.current,
            engine: engine,
            options: {
                width: 600,
                height: 600,
                wireframes: false,
                background: '#0a0a0a'
            }
        });

        // Create Pegs
        const pegs = [];
        const rows = 12;
        const spacing = 40;
        for (let i = 0; i < rows; i++) {
            for (let j = 0; j <= i; j++) {
                let x = 300 + (j * spacing) - (i * spacing / 2);
                let y = 100 + (i * spacing);
                pegs.push(Bodies.circle(x, y, 6, { 
                    isStatic: true,
                    render: { fillStyle: '#4b5563' }
                }));
            }
        }

        // Bins
        const bins = [];
        for (let i=0; i < rows; i++) {
            let x = 300 + (i * spacing) - (rows * spacing / 2) + (spacing/2);
            let y = 100 + (rows * spacing) + 20;
            bins.push(Bodies.rectangle(x, y, 2, 50, { isStatic: true, render: { fillStyle: '#374151' } }));
        }

        Composite.add(engine.world, [...pegs, ...bins]);

        Render.run(render);
        const runner = Runner.create();
        Runner.run(runner, engine);

        return () => {
            Render.stop(render);
            Runner.stop(runner);
            Engine.clear(engine);
            render.canvas.remove();
        };
    }, []);

    const dropBall = () => {
        if (100 > balance) return alert("Not enough balance for $100 drop.");
        updateBalance(-100);
        const ball = Matter.Bodies.circle(300 + (Math.random()*2-1), 30, 8, {
            restitution: 0.8,
            render: { fillStyle: '#E0115F' }
        });
        Matter.Composite.add(engineRef.current.world, ball);
        
        // Wait for it to fall to determine simplistic win/loss based on x position... 
        // A full implementation requires collision events with bottom sensors, here we simulate payout after a timeout.
        setTimeout(() => {
            const mult = (Math.random() * 2).toFixed(1); // Simplistic outcome for MVP
            updateBalance(100 * mult);
        }, 4000);
    };

    return (
        <div className="w-full flex flex-col items-center">
             <div className="flex justify-between w-full max-w-2xl mb-4">
                 <button onClick={()=>setGame(null)} className="text-gray-400 font-bold">Back</button>
                 <button onClick={dropBall} className="px-8 py-3 rounded font-bold bg-purple-600 hover:bg-purple-500 text-white shadow-lg rank-glow">DROP BALL ($100)</button>
             </div>
             <div ref={sceneRef} className="rounded border border-gray-800 overflow-hidden" />
        </div>
    );
};


// ------------ Hub ------------
const Hub = () => {
    const { balance, lives, rank, setGame } = useContext(GameContext);

    return (
        <div className="w-full max-w-6xl mx-auto flex flex-col items-center justify-center p-8">
            <header className="w-full flex justify-between items-center mb-16 p-6 bg-gray-900 border rank-border border-2 rounded-xl shadow-2xl">
                 <div>
                     <h1 className="text-3xl font-black tracking-tighter">Himurim</h1>
                     <div className="text-gray-400 text-sm mt-1">Acct: ID_489X_USR</div>
                 </div>
                 
                 <div className="flex flex-col items-center">
                     <div className="text-5xl font-mono font-black tracking-tight rank-text">${balance.toFixed(2).toLocaleString()}</div>
                     <div className="uppercase tracking-widest text-sm font-bold text-gray-500 mt-1" style={{color: rank.color}}>{rank.name} TIER</div>
                 </div>

                 <div className="flex space-x-1">
                     {[...Array(3)].map((_, i) => (
                         <div key={i} dangerouslySetInnerHTML={{__html: UI_ICONS.heart}} style={{ opacity: i < lives ? 1 : 0.3, filter: i < lives ? 'drop-shadow(0 0 5px #E0115F)' : '' }} />
                     ))}
                 </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-4xl mx-auto">
                <div onClick={()=>setGame('snake')} className="game-card cursor-pointer bg-gray-900 border border-gray-700 p-6 rounded-xl flex flex-col items-center hover:border-gray-500">
                    <div className="w-full h-40 bg-gray-800 rounded mb-4 flex items-center justify-center p-4">
                        <div className="w-full h-full grid grid-cols-5 grid-rows-4 gap-1 opacity-60">
                             <div className="col-start-2 row-start-2 bg-green-500 w-full h-full"></div>
                             <div className="col-start-3 row-start-2 bg-green-400 w-full h-full"></div>
                             <div className="col-start-4 row-start-2 bg-green-400 w-full h-full"></div>
                             <div className="col-start-4 row-start-3 bg-red-600 w-full h-full flex items-center justify-center font-bold text-xs">M</div>
                        </div>
                    </div>
                    <h3 className="text-2xl font-bold uppercase w-full text-center">Snake Mines</h3>
                    <p className="text-gray-400 text-sm text-center mt-2">High Stakes Grid Survival</p>
                </div>

                <div onClick={()=>setGame('pegdrop')} className="game-card cursor-pointer bg-gray-900 border border-gray-700 p-6 rounded-xl flex flex-col items-center hover:border-gray-500">
                    <div className="w-full h-40 bg-gray-800 rounded mb-4 flex flex-col items-center justify-end relative pb-4 overflow-hidden">
                        {[...Array(5)].map((_, r) => (
                             <div key={r} className="flex space-x-2 mb-2 justify-center opacity-40">
                                 {[...Array(r+1)].map((_, p) => <div key={p} className="w-2 h-2 rounded-full bg-white"></div>)}
                             </div>
                        ))}
                    </div>
                    <h3 className="text-2xl font-bold uppercase w-full text-center">Peg Drop</h3>
                    <p className="text-gray-400 text-sm text-center mt-2">Plinko Probability Matrix</p>
                </div>
            </div>
        </div>
    );
};


// ------------ Main App Component ------------
const App = () => {
    const [balance, setBalance] = useState(1000);
    const [lives, setLives] = useState(3);
    const [activeGame, setActiveGame] = useState(null);
    const [showBankrupt, setShowBankrupt] = useState(false);

    const rank = getRank(balance);

    // Update Theme CSS Variable
    useEffect(() => {
        document.documentElement.style.setProperty('--current-rank-color', rank.color);
    }, [rank]);

    const updateBalance = (amount) => {
        setBalance(prev => {
            const newBal = prev + amount;
            if (newBal <= 0) {
                 const newLives = lives - 1;
                 setLives(newLives);
                 if (newLives <= 0) {
                     setShowBankrupt(true);
                     return 0; // Total Bankruptcy
                 } else {
                     alert("Life Lost! You hit $0.");
                     return 0; // Keep going at $0
                 }
            }
            return newBal;
        });
    };

    const handleReset = () => {
        setBalance(1000);
        setLives(3);
        setActiveGame(null);
        setShowBankrupt(false);
    };

    return (
        <GameContext.Provider value={{ balance, updateBalance, lives, rank, setGame: setActiveGame }}>
             {showBankrupt && <BankruptModal onReset={handleReset} />}
             <div className="w-full h-full min-h-screen py-10 transition-colors duration-1000" style={{ background: `radial-gradient(circle at top, ${rank.color}15 0%, transparent 60%)`}}>
                 {activeGame === null && <Hub />}
                 {activeGame === 'snake' && <SnakeMines />}
                 {activeGame === 'pegdrop' && <PegDrop />}
             </div>
        </GameContext.Provider>
    );
};

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App />);
