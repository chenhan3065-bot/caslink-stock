
import React, { useState, useEffect } from 'react';
import { InventoryItem } from '../types';
import { Plus, Minus, Tag, Package, Hash, ShieldAlert } from 'lucide-react';

interface StockDialogProps {
  item: InventoryItem | null;
  onUpdate: (id: string, updatedItem: Partial<InventoryItem>) => void;
  onAdd: (newItem: Omit<InventoryItem, 'id'>) => void;
  onClose: () => void;
}

const StockDialog: React.FC<StockDialogProps> = ({ item, onUpdate, onAdd, onClose }) => {
  const [name, setName] = useState(item?.name || '');
  const [category, setCategory] = useState(item?.category || '');
  const [sku, setSku] = useState(item?.sku || '');
  const [minStock, setMinStock] = useState(item?.minStock || 5);
  const [currentQty, setCurrentQty] = useState(item?.quantity || 0);
  const [adjustmentStep, setAdjustmentStep] = useState<number>(1);

  const handleSave = () => {
    if (!name || !category || !sku) {
      alert("Please fill in all identity fields.");
      return;
    }

    const payload = {
      name,
      category,
      sku,
      minStock,
      quantity: currentQty
    };

    if (item) {
      onUpdate(item.id, payload);
    } else {
      onAdd(payload);
    }
    onClose();
  };

  const adjustQty = (delta: number) => {
    setCurrentQty(prev => Math.max(0, prev + delta));
  };

  return (
    <div className="space-y-5 py-1">
      {/* Identity Fields */}
      <div className="space-y-4">
        <div>
          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 mb-1 block">Product Name</label>
          <div className="relative">
            <Package size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-transparent focus:border-[#8B1D1D]/20 focus:bg-white rounded-2xl transition-all outline-none text-sm font-medium"
              placeholder="e.g. MacBook Pro M3"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 mb-1 block">SKU Reference</label>
            <div className="relative">
              <Hash size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-transparent focus:border-[#8B1D1D]/20 focus:bg-white rounded-2xl transition-all outline-none text-sm font-mono"
                placeholder="SKU-001"
              />
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 mb-1 block">Category</label>
            <div className="relative">
              <Tag size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-transparent focus:border-[#8B1D1D]/20 focus:bg-white rounded-2xl transition-all outline-none text-sm font-medium"
                placeholder="Hardware"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 mb-1 block">Safety Threshold (Min Stock)</label>
          <div className="relative">
            <ShieldAlert size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="number"
              value={minStock}
              onChange={(e) => setMinStock(Math.max(0, parseInt(e.target.value) || 0))}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-transparent focus:border-[#8B1D1D]/20 focus:bg-white rounded-2xl transition-all outline-none text-sm font-medium"
            />
          </div>
        </div>
      </div>

      <div className="h-px bg-gray-100" />

      {/* Stock Adjustment Section */}
      <div className="flex flex-col items-center justify-center space-y-4">
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em]">Quantity Control</span>
        
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => adjustQty(-adjustmentStep)}
            className="w-10 h-10 rounded-full border border-gray-200 flex items-center justify-center hover:bg-red-50 hover:text-red-600 hover:border-red-100 active:scale-90 transition-all"
          >
            <Minus size={18} />
          </button>
          
          <div className="flex flex-col items-center">
            <span className="text-4xl font-bold text-[#8B1D1D] tabular-nums">{currentQty}</span>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-[9px] text-gray-400 uppercase font-bold tracking-tighter italic">Step:</span>
              <input
                type="number"
                value={adjustmentStep}
                onChange={(e) => setAdjustmentStep(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-12 text-center text-xs font-bold bg-gray-100 rounded-md py-0.5 outline-none focus:ring-1 focus:ring-[#8B1D1D]/20"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => adjustQty(adjustmentStep)}
            className="w-10 h-10 rounded-full border border-gray-200 flex items-center justify-center hover:bg-green-50 hover:text-green-600 hover:border-green-100 active:scale-90 transition-all"
          >
            <Plus size={18} />
          </button>
        </div>
      </div>

      <button
        onClick={handleSave}
        className="w-full bg-[#8B1D1D] text-[#E5D1B0] font-bold py-4 rounded-3xl transition-all active:scale-[0.98] shadow-lg shadow-[#8B1D1D]/20 hover:bg-[#701616]"
      >
        {item ? 'UPDATE ARCHIVE' : 'ADD TO ARCHIVES'}
      </button>
    </div>
  );
};

export default StockDialog;
