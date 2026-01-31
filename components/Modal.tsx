
import React from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-[#E5D1B0]/40 backdrop-blur-md transition-opacity" 
        onClick={onClose} 
      />
      <div className="relative bg-white w-full max-w-[380px] rounded-[2.5rem] shadow-[0_32px_64px_-12px_rgba(139,29,29,0.15)] overflow-hidden transform transition-all animate-in fade-in zoom-in duration-300">
        <div className="px-8 pt-8 pb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold tracking-tight text-[#1D1D1F]">{title}</h3>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-300 hover:text-gray-900"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-8 pb-8">
          {children}
        </div>
      </div>
    </div>
  );
};

export default Modal;
