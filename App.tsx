import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  Search, Package, Plus, Minus, AlertCircle, 
  Trash2, Edit3, Zap, Sun, Moon, ChevronRight, RefreshCw,
  Database, Info, Tag, Hash
} from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { InventoryItem } from './types';
import { INITIAL_DATA } from './constants';
import Modal from './components/Modal';
import StockDialog from './components/StockDialog';

// --- Configuration ---
const SUPABASE_URL = 'https://ozmwpbwzmmyojinjihuo.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im96bXdwYnd6bW15b2ppbmppaHVvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk2MjY0OTIsImV4cCI6MjA4NTIwMjQ5Mn0.iTFMM-BwilDooEziWuLIy6svOC3C23tGi6oq2QLUQ-I';
const STORAGE_KEY = 'caslink_vault_v2';

// Detect if cloud is actually configured (checked against the provided URL)
const IS_CLOUD_READY = SUPABASE_URL.includes('supabase.co');

// Initialize Supabase Client
const supabase = IS_CLOUD_READY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const CaslinkLogo = ({ name }: { name: string }) => (
  <div className="flex flex-col items-center mb-8 pt-6">
    <h1 className="brand-font text-5xl font-bold brand-text tracking-tighter uppercase text-center">{name}</h1>
    <div className="flex items-center gap-2 mt-1">
      <div className="h-[1px] w-4 bg-[#8B1D1D]/30"></div>
      <p className="text-[9px] tracking-[0.4em] brand-text opacity-70 uppercase font-bold">Secure Archive</p>
      <div className="h-[1px] w-4 bg-[#8B1D1D]/30"></div>
    </div>
  </div>
);

const App: React.FC = () => {
  // --- Data State ---
  const [items, setItems] = useState<InventoryItem[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : INITIAL_DATA;
  });

  const [isSyncing, setIsSyncing] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [wakeLock, setWakeLock] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // --- Multi-User Realtime Collaboration ---
  useEffect(() => {
    if (!supabase) return;

    const initData = async () => {
      setIsSyncing(true);
      try {
        const { data, error } = await supabase.from('inventory').select('*').order('name');
        if (!error && data) {
          setItems(data as InventoryItem[]);
          setIsConnected(true);
        }
      } catch (err) {
        console.error('Initial fetch failed:', err);
      } finally {
        setIsSyncing(false);
      }
    };
    initData();

    // Subscribe to changes for live collaboration
    const channel = supabase
      .channel('inventory-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const newItem = payload.new as InventoryItem;
          setItems(prev => {
            if (prev.find(i => i.id === newItem.id)) return prev;
            return [newItem, ...prev];
          });
        } else if (payload.eventType === 'UPDATE') {
          const updatedItem = payload.new as InventoryItem;
          setItems(prev => prev.map(item => item.id === updatedItem.id ? updatedItem : item));
        } else if (payload.eventType === 'DELETE') {
          const deletedId = payload.old.id;
          setItems(prev => prev.filter(item => item.id !== deletedId));
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // --- Local Persistence (Fallback) ---
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  // --- Wake Lock ---
  const toggleWakeLock = async () => {
    if ('wakeLock' in navigator) {
      try {
        if (wakeLock) {
          await wakeLock.release();
          setWakeLock(null);
        } else {
          const sentinel = await (navigator as any).wakeLock.request('screen');
          setWakeLock(sentinel);
        }
      } catch (err) { console.error('Wake Lock failed:', err); }
    }
  };

  // --- Mutation Handlers ---
  const handleUpdateItem = async (id: string, updatedFields: Partial<InventoryItem>) => {
    setItems(prev => prev.map(item => item.id === id ? { ...item, ...updatedFields } : item));
    if (supabase) {
      const { error } = await supabase.from('inventory').update(updatedFields).eq('id', id);
      if (error) console.error('Update sync failed:', error);
    }
  };

  const handleAddItem = async (newItem: Omit<InventoryItem, 'id'>) => {
    const tempId = `temp-${Date.now()}`;
    const optimisticItem = { ...newItem, id: tempId };
    setItems(prev => [optimisticItem, ...prev]);

    if (supabase) {
      const { data, error } = await supabase.from('inventory').insert([newItem]).select();
      if (!error && data) {
        setItems(prev => prev.map(i => i.id === tempId ? data[0] : i));
      } else {
        console.error('Add sync failed:', error);
      }
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (confirm('Permanently delete this record?')) {
      setItems(prev => prev.filter(i => i.id !== id));
      if (supabase) {
        const { error } = await supabase.from('inventory').delete().eq('id', id);
        if (error) console.error('Delete sync failed:', error);
      }
      setExpandedId(null);
    }
  };

  const quickAdjust = async (e: React.MouseEvent, id: string, delta: number) => {
    e.stopPropagation();
    const item = items.find(i => i.id === id);
    if (!item) return;

    const newQty = Math.max(0, item.quantity + delta);
    setItems(prev => prev.map(i => i.id === id ? { ...i, quantity: newQty } : i));

    if (supabase) {
      // In a real production app, use an RPC for atomic increments
      // To keep it simple but functional:
      const { error } = await supabase.from('inventory').update({ quantity: newQty }).eq('id', id);
      if (error) console.error('Adjustment sync failed:', error);
    }
  };

  // --- Filtering ---
  const categories = useMemo(() => ['All', ...Array.from(new Set(items.map(i => i.category)))], [items]);
  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                           item.sku.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = filterCategory === 'All' || item.category === filterCategory;
      return matchesSearch && matchesCategory;
    });
  }, [items, searchQuery, filterCategory]);

  return (
    <div className="min-h-screen px-4 py-6 md:px-12 max-w-4xl mx-auto pb-40">
      <CaslinkLogo name="CASLINK" />

      {/* System Status Bar */}
      <div className="flex items-center justify-between mb-8 bg-white/40 apple-blur px-5 py-3 rounded-2xl border border-white/40 shadow-sm">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-full ${IS_CLOUD_READY && isConnected ? 'bg-green-100' : 'bg-gray-100'}`}>
            <Zap size={14} className={IS_CLOUD_READY && isConnected ? 'text-green-600' : 'text-gray-400'} />
          </div>
          <div className="flex flex-col">
            <p className="text-[9px] font-black brand-text uppercase tracking-widest leading-none">
              {IS_CLOUD_READY ? (isConnected ? 'Cloud Sync Active' : 'Connecting...') : 'Local Vault Mode'}
            </p>
            <p className="text-[8px] text-[#8B1D1D]/40 font-bold uppercase mt-1">
              Multi-device collaboration
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={toggleWakeLock}
            className={`p-2 transition-all rounded-xl ${wakeLock ? 'bg-yellow-100 text-yellow-600' : 'text-[#8B1D1D]/40 hover:text-[#8B1D1D]'}`}
            title="Keep Screen Awake"
          >
            {wakeLock ? <Sun size={18} className="animate-pulse" /> : <Moon size={18} />}
          </button>
          <button 
            onClick={() => window.location.reload()}
            className={`p-2 text-[#8B1D1D]/40 hover:text-[#8B1D1D] ${isSyncing ? 'animate-spin' : ''}`}
            title="Force Refresh"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* Search & Categories */}
      <div className="space-y-6 mb-8">
        <div className="relative group">
          <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8B1D1D]/30" />
          <input
            type="text"
            placeholder="Search archival database..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-4 bg-white/80 border border-transparent focus:border-[#8B1D1D]/20 rounded-3xl shadow-sm outline-none transition-all placeholder:text-[#8B1D1D]/20 text-sm font-medium backdrop-blur-sm"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`px-6 py-2 rounded-full text-[10px] font-black tracking-widest uppercase whitespace-nowrap transition-all border ${
                filterCategory === cat 
                ? 'bg-[#8B1D1D] text-[#E5D1B0] border-[#8B1D1D] shadow-lg shadow-[#8B1D1D]/20' 
                : 'bg-white/50 text-[#8B1D1D]/60 border-transparent hover:bg-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Unified High-Density List */}
      <div className="bg-white/70 border border-white/50 rounded-[2.5rem] shadow-xl overflow-hidden backdrop-blur-md">
        <div className="divide-y divide-[#8B1D1D]/5">
          {filteredItems.map(item => {
            const isLowStock = item.quantity <= item.minStock;
            const isExpanded = expandedId === item.id;

            return (
              <div 
                key={item.id}
                onClick={() => setExpandedId(isExpanded ? null : item.id)}
                className={`transition-all duration-300 relative group cursor-pointer ${
                  isExpanded ? 'bg-white shadow-inner' : 'hover:bg-white/40'
                }`}
              >
                {/* Visual indicator for low stock */}
                {isLowStock && <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-500 rounded-full my-4 ml-1" />}
                
                <div className="px-6 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                      isLowStock ? 'bg-red-50 text-red-500' : 'bg-[#E5D1B0]/30 text-[#8B1D1D]'
                    }`}>
                      <Package size={20} />
                    </div>
                    <div className="truncate">
                      <h3 className={`font-bold text-sm uppercase tracking-tight truncate ${isLowStock ? 'text-red-700' : 'text-[#1D1D1F]'}`}>
                        {item.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5 opacity-60">
                        <span className="text-[9px] font-black uppercase tracking-widest">{item.category}</span>
                        <span className="text-[9px]">•</span>
                        <span className="text-[9px] font-mono font-bold tracking-tighter uppercase">{item.sku}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="flex flex-col items-end">
                      <span className={`text-xl font-black tabular-nums ${isLowStock ? 'text-red-600' : 'brand-text'}`}>
                        {item.quantity}
                      </span>
                    </div>
                    <ChevronRight 
                      size={16} 
                      className={`text-[#8B1D1D]/20 transition-transform duration-500 ${isExpanded ? 'rotate-90 text-[#8B1D1D]' : ''}`} 
                    />
                  </div>
                </div>

                {/* Expansion Details */}
                <div className={`transition-all duration-500 ease-in-out ${isExpanded ? 'max-h-96 opacity-100 border-t border-[#8B1D1D]/5' : 'max-h-0 opacity-0 overflow-hidden'}`}>
                  <div className="p-6 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-gray-50/50 p-3 rounded-2xl border border-gray-100">
                        <p className="text-[8px] font-bold text-gray-400 uppercase tracking-widest mb-1">Stock Limit</p>
                        <p className={`text-xs font-black ${isLowStock ? 'text-red-500' : 'brand-text'}`}>{item.minStock} units minimum</p>
                      </div>
                      <div className="bg-gray-50/50 p-3 rounded-2xl border border-gray-100">
                        <p className="text-[8px] font-bold text-gray-400 uppercase tracking-widest mb-1">Status</p>
                        <p className={`text-xs font-black uppercase ${isLowStock ? 'text-red-500' : 'text-green-600'}`}>
                          {isLowStock ? 'Critical' : 'Stable'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 pt-2">
                      <div className="flex gap-2">
                        <button
                          onClick={(e) => quickAdjust(e, item.id, -1)}
                          className="w-10 h-10 bg-white rounded-xl border border-gray-100 text-[#8B1D1D]/40 flex items-center justify-center hover:bg-red-50 hover:text-red-600 transition-all shadow-sm active:scale-90"
                        >
                          <Minus size={16} />
                        </button>
                        <button
                          onClick={(e) => quickAdjust(e, item.id, 1)}
                          className="w-10 h-10 bg-white rounded-xl border border-gray-100 text-[#8B1D1D]/40 flex items-center justify-center hover:bg-green-50 hover:text-green-600 transition-all shadow-sm active:scale-90"
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                      
                      <div className="flex gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedItem(item);
                            setIsModalOpen(true);
                          }}
                          className="px-4 h-10 bg-[#8B1D1D] text-[#E5D1B0] rounded-xl font-bold text-[10px] tracking-widest uppercase hover:opacity-90 transition-all shadow-md active:scale-95 flex items-center gap-2"
                        >
                          <Edit3 size={12} />
                          Modify
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteItem(item.id);
                          }}
                          className="w-10 h-10 bg-white rounded-xl border border-gray-100 text-red-300 flex items-center justify-center hover:text-red-600 hover:bg-red-50 transition-all shadow-sm active:scale-90"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {filteredItems.length === 0 && (
            <div className="py-20 flex flex-col items-center text-center opacity-20">
              <Database size={48} className="text-[#8B1D1D] mb-4" />
              <p className="font-black text-[10px] tracking-[0.3em] uppercase">No archives detected</p>
            </div>
          )}
        </div>
      </div>

      {/* Floating Action Button */}
      <button 
        onClick={() => {
          setSelectedItem(null);
          setIsModalOpen(true);
        }}
        className="fixed bottom-10 right-10 w-16 h-16 bg-[#8B1D1D] text-[#E5D1B0] rounded-full shadow-[0_20px_40px_-12px_rgba(139,29,29,0.5)] flex items-center justify-center hover:scale-110 active:scale-90 transition-all z-40 group ring-4 ring-[#E5D1B0]"
      >
        <Plus size={32} className="group-hover:rotate-90 transition-transform duration-500" strokeWidth={3} />
      </button>

      {/* Dialogs */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={selectedItem ? "Modify Archive" : "New Entry"}
      >
        <StockDialog
          item={selectedItem}
          onUpdate={handleUpdateItem}
          onAdd={handleAddItem}
          onClose={() => setIsModalOpen(false)}
        />
      </Modal>

      {/* Mobile Footer Stats */}
      <div className="fixed bottom-0 left-0 right-0 h-24 bg-[#E5D1B0]/80 apple-blur border-t border-[#8B1D1D]/10 flex items-center justify-around px-8 safe-bottom md:hidden z-30">
         <div className="text-center">
            <p className="text-xl font-black brand-text leading-none">{items.length}</p>
            <p className="text-[8px] font-black uppercase text-[#8B1D1D]/40 tracking-widest mt-1">Files</p>
         </div>
         <div className="text-center">
            <p className="text-xl font-black brand-text leading-none">{items.reduce((a, b) => a + b.quantity, 0)}</p>
            <p className="text-[8px] font-black uppercase text-[#8B1D1D]/40 tracking-widest mt-1">Total</p>
         </div>
         <div className="text-center">
            <p className="text-xl font-black text-red-500 leading-none">
              {items.filter(i => i.quantity <= i.minStock).length}
            </p>
            <p className="text-[8px] font-black uppercase text-red-400/60 tracking-widest mt-1">Alerts</p>
         </div>
      </div>
    </div>
  );
};

export default App;