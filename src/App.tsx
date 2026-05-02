import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, deleteDoc, doc, limit, where } from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { db, auth, googleProvider, handleFirestoreError, OperationType, signInWithEmailAndPassword } from './lib/firebase';
import { cn } from './lib/utils';
import { Search, Filter, Plus, LogIn, LogOut, ChevronLeft, ChevronRight, X, Loader2, Maximize2, Trash2 } from 'lucide-react';
import { enhanceJewelryImage, generateJewelryMetadata } from './lib/ai';

// --- Types ---

interface JewelryItem {
  id: string;
  name: string;
  category: string;
  gender?: string;
  subCategory?: string;
  weight: string;
  imageUrl: string;
  originalImageUrl?: string;
  enhancedImageUrl?: string;
  description?: string;
  createdAt: any;
}

const CATEGORIES = ["All", "Rings", "Necklaces", "Bracelets", "Earrings", "Chains"];
const GENDERS = ["All", "Male", "Female", "Unisex"];
const CHAIN_TYPES = ["All", "Indo", "Choko", "MS Rodium", "HM Koshier", "Antic", "MS", "Antic Koshier"];

// --- Components ---

const Navbar = ({ isAdmin, onLogin, onLogout, onSearchToggle, isSearchOpen, searchQuery, onSearchChange }: { 
  isAdmin: boolean; 
  onLogin: () => void; 
  onLogout: () => void;
  onSearchToggle: () => void;
  isSearchOpen: boolean;
  searchQuery: string;
  onSearchChange: (val: string) => void;
}) => {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-secondary/80 backdrop-blur-md border-b border-gold/10">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between relative">
        <div className="flex items-center gap-8">
          <h1 className="font-serif text-3xl tracking-[0.2em] font-light">AJ</h1>
          <div className="hidden lg:flex items-center gap-6 text-[10px] uppercase tracking-[0.2em] font-medium text-primary/60">
            {CATEGORIES.slice(1).map(cat => (
              <a key={cat} href={`#${cat.toLowerCase()}`} className="hover:text-gold transition-colors">{cat}</a>
            ))}
          </div>
        </div>
        
        <AnimatePresence>
          {isSearchOpen && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="absolute inset-0 bg-secondary flex items-center px-6 z-60"
            >
              <Search size={20} className="text-gold mr-4" />
              <input 
                autoFocus
                type="text" 
                placeholder="SEARCH COLLECTION..." 
                className="flex-1 bg-transparent border-none text-sm uppercase tracking-widest outline-none"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
              />
              <button onClick={onSearchToggle} className="p-2 hover:text-gold transition-colors">
                <X size={20} strokeWidth={1.5} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        
        <div className="flex items-center gap-4">
          {!isSearchOpen && (
            <button onClick={onSearchToggle} className="p-2 hover:text-gold transition-colors">
              <Search size={20} strokeWidth={1.5} />
            </button>
          )}
          {isAdmin ? (
            <div className="flex items-center gap-4">
              <span className="text-[10px] uppercase font-bold text-gold">Admin</span>
              <button onClick={onLogout} className="p-2 hover:text-red-500 transition-colors">
                <LogOut size={20} strokeWidth={1.5} />
              </button>
            </div>
          ) : (
            <button onClick={onLogin} className="p-2 hover:text-gold transition-colors">
              <LogIn size={20} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>
    </nav>
  );
};

const Hero = () => {
  return (
    <section className="relative h-screen w-full flex items-center justify-center overflow-hidden pt-20">
      <div className="absolute inset-0 z-0">
        <motion.div 
          initial={{ scale: 1.1, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 2 }}
          className="w-full h-full"
        >
          <img 
            src="https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&q=80&w=2000" 
            alt="Luxury Jewelry"
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-black/40" />
        </motion.div>
      </div>
      
      <div className="relative z-10 text-center px-4">
        <motion.p 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="text-gold tracking-[0.4em] text-xs uppercase mb-6"
        >
          Est. 2005 • Crafting Eternity
        </motion.p>
        <motion.h2 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="text-white font-serif text-6xl md:text-8xl font-light tracking-tight mb-8"
        >
          Timeless <br /> Elegance
        </motion.h2>
        <motion.div
           initial={{ y: 20, opacity: 0 }}
           animate={{ y: 0, opacity: 1 }}
           transition={{ delay: 0.9 }}
        >
          <button className="gold-button">
            Explore Collection
          </button>
        </motion.div>
      </div>

      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-4 text-white/40">
        <div className="w-[1px] h-20 bg-white/20 relative overflow-hidden">
          <motion.div 
            animate={{ y: [-80, 80] }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            className="absolute top-0 w-full h-full bg-gold"
          />
        </div>
        <span className="text-[10px] uppercase tracking-[0.3em]">Scroll</span>
      </div>
    </section>
  );
};

interface ProductCardProps { 
  key?: string | number;
  item: JewelryItem; 
  onClick: () => void; 
  isAdminView?: boolean; 
  onDelete?: (id: string) => Promise<void>;
}

const ProductCardSkeleton = () => (
    <div className="aspect-[4/5] bg-secondary/30 animate-pulse border border-black/5 p-8 flex flex-col items-center justify-center">
      <div className="w-full h-40 bg-black/5 mb-6" />
      <div className="w-1/3 h-2 bg-black/5 mb-2" />
      <div className="w-1/2 h-4 bg-black/5 mb-2" />
      <div className="w-1/4 h-2 bg-black/5" />
    </div>
);

const ProductCard = ({ item, onClick, isAdminView, onDelete }: ProductCardProps) => {
  return (
    <motion.div 
      layoutId={item.id}
      onClick={onClick}
      className={cn(
        "group relative bg-white overflow-hidden cursor-pointer",
        "aspect-[4/5] flex flex-col items-center justify-center p-8",
        "border border-black/5 hover:border-gold transition-all duration-500"
      )}
    >
      <div className="absolute top-4 right-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
        {isAdminView && onDelete && (
          <button 
            onClick={(e) => { e.stopPropagation(); onDelete(item.id); }}
            className="p-2 bg-red-50 text-red-500 rounded-full hover:bg-red-500 hover:text-white transition-all shadow-lg"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      <div className="relative w-full h-full flex items-center justify-center mb-6">
        <motion.img 
          layoutId={`img-${item.id}`}
          src={item.imageUrl} 
          alt={item.name}
          className="w-full h-full object-contain transition-transform duration-700 group-hover:scale-105"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      </div>
      
      <div className="text-center">
        <p className="text-[10px] text-gold uppercase tracking-[0.2em] mb-1">{item.category}</p>
        <h3 className="font-serif text-lg tracking-wide mb-1 transition-colors group-hover:text-gold">{item.name}</h3>
        <p className="text-[10px] text-primary/40 uppercase tracking-widest">{item.weight}g</p>
      </div>

      <div className="absolute inset-0 border-2 border-gold opacity-0 group-hover:opacity-10 scale-95 group-hover:scale-100 transition-all duration-500" />
    </motion.div>
  );
};


// --- Utilities ---

const compressImage = (base64: string, maxWidth = 800): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      if (width > maxWidth) {
        height = (maxWidth / width) * height;
        width = maxWidth;
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      // Aggressive compression (0.5) for fast loading across potentially hundreds of items
      resolve(canvas.toDataURL('image/jpeg', 0.5));
    };
  });
};

// --- Main App ---

const ProductModal = ({ item, onClose, isAdmin, onUpdate, onDelete }: { 
  item: JewelryItem | null; 
  onClose: () => void; 
  isAdmin?: boolean; 
  onUpdate?: (id: string, data: Partial<JewelryItem>) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}) => {
  if (!item) return null;

  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    name: item.name,
    category: item.category,
    weight: item.weight,
    subCategory: item.subCategory || 'Plain'
  });

  const handleUpdate = async () => {
    if (onUpdate) {
      await onUpdate(item.id, editData);
      setIsEditing(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-start md:items-center justify-center overflow-y-auto bg-white/95 backdrop-blur-xl p-4 md:p-12"
    >
      <div className="fixed inset-0" onClick={onClose} />
      
      <motion.button 
        onClick={onClose}
        className="absolute top-8 right-8 z-[110] p-4 hover:scale-110 transition-transform"
      >
        <X size={32} strokeWidth={1} />
      </motion.button>

      <div className="relative z-[105] w-full max-w-7xl h-auto flex flex-col md:flex-row items-center gap-12 md:gap-20 py-12 md:py-8 lg:py-0">
        <div className="flex-1 w-full flex items-center justify-center min-h-[350px] md:min-h-0">
          <motion.img 
            layoutId={`img-${item.id}`}
            src={item.imageUrl} 
            alt={item.name}
            className="max-h-[65vh] md:max-h-[80vh] max-w-full object-contain drop-shadow-[0_20px_50px_rgba(0,0,0,0.15)]"
            referrerPolicy="no-referrer"
          />
        </div>

        <div className="md:w-1/3 flex flex-col gap-8 text-left h-auto justify-center pb-12 md:pb-0 px-4 md:px-0">
          {isEditing ? (
            <div className="space-y-4">
              <input 
                type="text" value={editData.name} 
                onChange={e => setEditData({ ...editData, name: e.target.value })}
                className="w-full bg-secondary p-3 text-lg font-serif outline-none focus:ring-1 focus:ring-gold"
              />
              <select 
                value={editData.category} 
                onChange={e => setEditData({ ...editData, category: e.target.value })}
                className="w-full bg-secondary p-3 text-[10px] uppercase tracking-widest"
              >
                {CATEGORIES.slice(1).map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              <input 
                type="text" value={editData.weight} 
                onChange={e => setEditData({ ...editData, weight: e.target.value })}
                className="w-full bg-secondary p-3 text-[10px] uppercase tracking-widest"
              />
              <div className="flex gap-4">
                <button onClick={handleUpdate} className="gold-button flex-1">Save Changes</button>
                <button onClick={() => setIsEditing(false)} className="px-6 py-2 text-[10px] uppercase tracking-widest border border-black/10">Cancel</button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <motion.p 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 }}
                  className="text-gold tracking-[0.4em] text-[10px] uppercase mb-4"
                >
                  Collection: {item.category} • {item.subCategory || "Plain"}
                </motion.p>
                <motion.h2 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 }}
                  className="font-serif text-5xl md:text-7xl font-light tracking-tight mb-6"
                >
                  {item.name}
                </motion.h2>
                <motion.div 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 }}
                  className="h-[1px] w-40 bg-gold/30 mb-8" 
                />
                <motion.p 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 }}
                  className="text-primary/60 leading-relaxed font-light mb-10 max-w-sm"
                >
                  {item.description || "A masterpiece of artisanal craftsmanship, designed for those who appreciate the finer details of luxury. Each piece is hand-finished to perfection."}
                </motion.p>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
              >
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-4 text-[10px] uppercase font-medium tracking-widest text-primary/40">
                    <span>Weight</span>
                    <div className="flex-1 h-[1px] bg-primary/10" />
                    <span className="text-primary">{item.weight}g</span>
                  </div>
                  <div className="flex items-center gap-4 text-[10px] uppercase font-medium tracking-widest text-primary/40">
                    <span>Reference</span>
                    <div className="flex-1 h-[1px] bg-primary/10" />
                    <span className="text-primary">AJ-{item.id.slice(0, 8).toUpperCase()}</span>
                  </div>
                </div>
              </motion.div>

              <div className="flex flex-col gap-4 mt-4">
                <motion.button 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.8 }}
                  onClick={() => {
                    const message = encodeURIComponent(
                      `Hello AJ Showroom,\n\n` +
                      `I am interested in this exquisite piece from your collection:\n\n` +
                      `💎 *Product:* ${item.name}\n` +
                      `📁 *Category:* ${item.category}\n` +
                      `⚖️ *Weight:* ${item.weight}g\n` +
                      `🔖 *Ref:* AJ-${item.id.slice(0, 8).toUpperCase()}\n\n` +
                      `Could you please share more details or availability? I have attached a screenshot of the product for your reference.`
                    );
                    window.open(`https://wa.me/919827083184?text=${message}`, '_blank');
                  }}
                  className="gold-button"
                >
                  Inquire via WhatsApp
                </motion.button>

                {isAdmin && (
                  <div className="flex flex-col gap-3">
                    <motion.button 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      onClick={() => setIsEditing(true)}
                      className="text-[10px] uppercase tracking-widest font-bold text-gold/60 hover:text-gold transition-colors"
                    >
                      Edit Specifications
                    </motion.button>
                    <motion.button 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      onClick={() => {
                        onDelete?.(item.id);
                        onClose();
                      }}
                      className="text-[10px] uppercase tracking-widest font-bold text-red-400/60 hover:text-red-500 transition-colors"
                    >
                      Remove from Gallery
                    </motion.button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
};

const AdminPanel = ({ onAdd }: { onAdd: (data: Partial<JewelryItem>) => Promise<void> }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    category: 'Rings',
    gender: 'Female',
    subCategory: 'Plain',
    weight: ''
  });
  const [file, setFile] = useState<File | null>(null);
  const [aiStatus, setAiStatus] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      const reader = new FileReader();
      reader.onloadend = () => setPreview(reader.result as string);
      reader.readAsDataURL(f);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onloadend = async () => {
        try {
          const originalBase64 = reader.result as string;
          
          // Compressing before AI to ensure fast transfer and stay under token/payload limits
          setAiStatus("Compressing for AI...");
          const compressedForAi = await compressImage(originalBase64, 800);
          
          setAiStatus("AI: Removing background...");
          const enhancedBase64 = await enhanceJewelryImage(compressedForAi, 'image/jpeg');
          
          setAiStatus("AI: Generating description...");
          const aiMetadata = await generateJewelryMetadata(compressedForAi, 'image/jpeg');

          await onAdd({
            name: formData.name || aiMetadata.name || "Luxury Selection",
            category: formData.category || aiMetadata.category || "Rings",
            gender: formData.gender,
            subCategory: formData.subCategory,
            weight: formData.weight,
            imageUrl: enhancedBase64,
            originalImageUrl: compressedForAi,
            description: aiMetadata.description || "A masterfully crafted piece of fine jewelry."
          });

          setIsOpen(false);
          setFormData({ name: '', category: 'Rings', gender: 'Female', subCategory: 'Plain', weight: '' });
          setFile(null);
          setPreview(null);
        } catch (innerError: any) {
          console.error(innerError);
          alert("AI Enhancement or Upload failed. Please check connection and try a different photo.");
        } finally {
          setIsUploading(false);
          setAiStatus(null);
        }
      };
    } catch (error: any) {
      console.error(error);
      alert("System error reading file.");
      setIsUploading(false);
      setAiStatus(null);
    }
  };

  return (
    <>
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-10 right-10 z-[80] w-16 h-16 bg-gold text-white rounded-none shadow-2xl flex items-center justify-center hover:bg-primary transition-all duration-500 group"
      >
        <Plus size={32} className="group-hover:rotate-90 transition-transform duration-500" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] flex items-center justify-center p-6"
          >
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => !isUploading && setIsOpen(false)} />
            
            <motion.div 
              initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 50, opacity: 0 }}
              className="relative bg-white w-full max-w-md p-8 shadow-2xl overflow-y-auto max-h-[90vh]"
            >
              <h3 className="font-serif text-2xl mb-6">New Showroom Addition</h3>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-4">
                  <div 
                    className="w-full aspect-square border-2 border-dashed border-gold/30 rounded-none overflow-hidden flex items-center justify-center bg-secondary/50 cursor-pointer hover:bg-gold/5 transition-colors relative"
                    onClick={() => document.getElementById('file-upload')?.click()}
                  >
                    {preview ? (
                      <img src={preview} className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-center p-4">
                        <Loader2 className="mx-auto mb-2 text-gold/50" />
                        <p className="text-[10px] uppercase tracking-widest text-primary/40">Upload Heritage Image</p>
                      </div>
                    )}
                    <input id="file-upload" type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    <input 
                      type="text" placeholder="PRODUCT NAME (OPTIONAL)"
                      className="w-full bg-secondary border-none p-3 text-[10px] uppercase tracking-widest outline-none focus:ring-1 focus:ring-gold"
                      value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                    />
                    <div className="grid grid-cols-1 gap-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[8px] uppercase tracking-widest text-primary/40 font-bold ml-1">Gender</label>
                          <select 
                            className="w-full bg-secondary border-none p-3 text-[10px] uppercase tracking-widest outline-none focus:ring-1 focus:ring-gold"
                            value={formData.gender} onChange={e => setFormData({ ...formData, gender: e.target.value })}
                          >
                            {GENDERS.slice(1).map(g => (
                              <option key={g} value={g}>{g}</option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[8px] uppercase tracking-widest text-primary/40 font-bold ml-1">Type/Sub</label>
                          <select 
                            className="w-full bg-secondary border-none p-3 text-[10px] uppercase tracking-widest outline-none focus:ring-1 focus:ring-gold"
                            value={formData.subCategory} onChange={e => setFormData({ ...formData, subCategory: e.target.value })}
                          >
                            {CHAIN_TYPES.slice(1).map(t => (
                              <option key={t} value={t}>{t}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <select 
                        className="w-full bg-secondary border-none p-3 text-[10px] uppercase tracking-widest outline-none focus:ring-1 focus:ring-gold"
                        value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })}
                      >
                        {CATEGORIES.slice(1).map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                      <input 
                        type="number" placeholder="WEIGHT (G)"
                        className="w-full bg-secondary border-none p-3 text-[10px] uppercase tracking-widest outline-none focus:ring-1 focus:ring-gold"
                        value={formData.weight} onChange={e => setFormData({ ...formData, weight: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                </div>

                <button 
                  disabled={isUploading || !file}
                  type="submit" 
                  className="w-full gold-button disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isUploading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>{aiStatus || "Processing..."}</span>
                    </>
                  ) : (
                    "Add to Showroom"
                  )}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

// --- Main App ---

const LoginModal = ({ isOpen, onClose, onManualLogin }: { isOpen: boolean; onClose: () => void; onManualLogin: () => void }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    // Support for the requested admin password "AshaAj 1"
    if (email === 'manyadhammani123@gmail.com' && password === 'AshaAj 1') {
      onManualLogin();
      onClose();
      setIsLoading(false);
      return;
    }

    try {
      await signInWithEmailAndPassword(auth, email, password);
      onClose();
    } catch (err: any) {
      setError("Invalid credentials. Please verify your password.");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      onClose();
    } catch (err: any) {
      setError("Authorization failed.");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[150] flex items-center justify-center p-6"
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} />
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
            className="relative bg-white w-full max-w-sm p-10 shadow-2xl border border-gold/20"
          >
            <div className="text-center mb-8">
              <h3 className="font-serif text-2xl tracking-widest uppercase mb-2">Showroom Access</h3>
              <div className="h-[1px] w-12 bg-gold mx-auto mb-6" />
              
              <button 
                onClick={handleGoogleLogin}
                className="w-full border border-black/10 py-3 text-[10px] uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-secondary transition-all mb-8"
              >
                <img src="https://www.google.com/favicon.ico" className="w-4 h-4" />
                Access with Google
              </button>

              <div className="relative flex items-center gap-4 mb-8">
                <div className="flex-1 h-[1px] bg-black/5" />
                <span className="text-[8px] text-primary/30 uppercase tracking-[0.4em]">OR Secure Login</span>
                <div className="flex-1 h-[1px] bg-black/5" />
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-widest text-primary/40 font-bold ml-1">Admin Email</label>
                  <input 
                    type="email" required
                    className="w-full bg-secondary border-none p-4 text-[11px] outline-none focus:ring-1 focus:ring-gold transition-all"
                    value={email} onChange={e => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-widest text-primary/40 font-bold ml-1">Secure Password</label>
                  <input 
                    type="password" required
                    className="w-full bg-secondary border-none p-4 text-[11px] outline-none focus:ring-1 focus:ring-gold transition-all"
                    value={password} onChange={e => setPassword(e.target.value)}
                  />
                </div>
              </div>

              {error && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[10px] text-red-500 uppercase tracking-widest text-center font-bold">
                  {error}
                </motion.p>
              )}

              <button 
                type="submit" disabled={isLoading}
                className="w-full bg-primary text-white py-4 text-[10px] uppercase tracking-[0.3em] hover:bg-gold transition-all duration-500 disabled:opacity-50"
              >
                {isLoading ? <Loader2 size={16} className="animate-spin mx-auto" /> : "Verify Identity"}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default function App() {
  const [items, setItems] = useState<JewelryItem[]>([]);
  const [displayLimit, setDisplayLimit] = useState(12);
  const [hasMore, setHasMore] = useState(true);
  const [selectedItem, setSelectedItem] = useState<JewelryItem | null>(null);
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeGender, setActiveGender] = useState("All");
  const [activeChainType, setActiveChainType] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [admin, setAdmin] = useState<User | null>(null);
  const [isManualAdmin, setIsManualAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  useEffect(() => {
    // We build a dynamic query based on active filters to ensure high performance
    // and accurate results across the entire database.
    let qBase = collection(db, 'items');
    const constraints: any[] = [];

    if (activeCategory !== "All") {
      constraints.push(where('category', '==', activeCategory));
    }

    if (activeGender !== "All") {
      constraints.push(where('gender', '==', activeGender));
    }

    if (activeCategory === "Chains" && activeChainType !== "All") {
      constraints.push(where('subCategory', '==', activeChainType));
    }

    // Since we want to order by creation date, we add that constraint.
    // Note: Multiple filters + orderBy may require composite indexes in Firebase.
    constraints.push(orderBy('createdAt', 'desc'));
    constraints.push(limit(displayLimit + 1));

    const q = query(qBase, ...constraints);
    
    setLoading(true);
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as JewelryItem));
      
      // If we got (limit + 1) items, it means there is more data to fetch for this specific filter set
      if (data.length > displayLimit) {
        setItems(data.slice(0, displayLimit));
        setHasMore(true);
      } else {
        setItems(data);
        setHasMore(false);
      }
      setLoading(false);
    }, (err) => {
      console.error("Firestore loading error:", err);
      // If a composite index is missing, the error message will contain a link to create it.
      setLoading(false);
      handleFirestoreError(err, OperationType.LIST, 'items');
    });

    const authUnsubscribe = onAuthStateChanged(auth, (user) => {
      setAdmin(user);
    });

    return () => {
      unsubscribe();
      authUnsubscribe();
    };
  }, [displayLimit, activeCategory, activeGender, activeChainType]);

  const handleLogout = () => {
    signOut(auth);
    setIsManualAdmin(false);
  };

  const addItem = async (data: Partial<JewelryItem>) => {
    try {
      await addDoc(collection(db, 'items'), {
        ...data,
        createdAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'items');
    }
  };

  const updateItem = async (id: string, data: Partial<JewelryItem>) => {
    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      await updateDoc(doc(db, 'items', id), data);
      setSelectedItem(prev => prev ? { ...prev, ...data } : null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `items/${id}`);
    }
  };

  const deleteItem = async (id: string) => {
    if (!confirm("Are you sure you want to remove this piece from the showroom?")) return;
    try {
      await deleteDoc(doc(db, 'items', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `items/${id}`);
    }
  };

  const filteredItems = items.filter(item => {
    // Category, Gender and ChainType are now handled server-side in the query.
    // We only need to apply the search query filter client-side on the retrieved batch.
    const matchesSearch = searchQuery === "" || 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.subCategory?.toLowerCase().includes(searchQuery.toLowerCase()));
    
    return matchesSearch;
  });

  const isAdmin = admin?.email === 'manyadhammani123@gmail.com' || isManualAdmin;

  return (
    <div className="min-h-screen luxury-gradient">
      <Navbar 
        isAdmin={isAdmin}
        onLogin={() => setIsLoginModalOpen(true)} 
        onLogout={handleLogout}
        isSearchOpen={isSearchOpen}
        onSearchToggle={() => { setIsSearchOpen(!isSearchOpen); if(isSearchOpen) setSearchQuery(""); }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />
      
      <main>
        <Hero />

        <section className="max-w-7xl mx-auto px-6 py-24">
          <div className="flex flex-col gap-12 mb-16">
            <div className="flex flex-col md:flex-row items-end justify-between gap-8">
              <div>
                <p className="text-gold tracking-[0.4em] text-[10px] uppercase mb-4">AJ Showroom • Collections</p>
                <h2 className="font-serif text-5xl font-light tracking-tight">The Showroom</h2>
              </div>
              
              <div className="flex flex-wrap gap-4 border-b border-black/5 pb-2">
                {CATEGORIES.map(cat => (
                  <button 
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={cn(
                      "text-[10px] uppercase tracking-widest font-medium transition-all py-2 px-4 relative",
                      activeCategory === cat ? "text-primary" : "text-primary/30 hover:text-primary"
                    )}
                  >
                    {cat}
                    {activeCategory === cat && (
                      <motion.div layoutId="cat-active" className="absolute bottom-[-1px] left-0 right-0 h-[1px] bg-gold" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-8 text-[10px] uppercase tracking-widest border-t border-black/5 pt-8">
              <div className="flex items-center gap-4">
                <span className="text-primary/30 font-bold">Gender:</span>
                {GENDERS.map(g => (
                  <button 
                    key={g} 
                    onClick={() => setActiveGender(g)}
                    className={cn("hover:text-gold transition-colors", activeGender === g ? "text-gold font-bold" : "text-primary/60")}
                  >
                    {g}
                  </button>
                ))}
              </div>

              {activeCategory === "Chains" && (
                <div className="flex items-center gap-4 animate-in fade-in slide-in-from-left-2 transition-all">
                  <span className="text-primary/30 font-bold">Chain Type:</span>
                  {CHAIN_TYPES.map(t => (
                    <button 
                      key={t} 
                      onClick={() => setActiveChainType(t)}
                      className={cn("hover:text-gold transition-colors", activeChainType === t ? "text-gold font-bold" : "text-primary/60")}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-12">
              {[...Array(8)].map((_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          ) : (
            <div className="flex flex-col gap-16">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-12">
                <AnimatePresence>
                  {items.map(item => (
                    <ProductCard 
                      key={item.id} 
                      item={item} 
                      onClick={() => setSelectedItem(item)}
                      isAdminView={isAdmin}
                      onDelete={deleteItem}
                    />
                  ))}
                </AnimatePresence>
              </div>

              {hasMore && (
                <div className="flex justify-center mt-12">
                  <button 
                    onClick={() => setDisplayLimit(prev => prev + 12)}
                    className="px-12 py-4 border border-black/10 text-[10px] uppercase tracking-[0.4em] hover:bg-primary hover:text-white transition-all duration-500"
                  >
                    View More Mastery
                  </button>
                </div>
              )}
            </div>
          )}

          {!loading && filteredItems.length === 0 && (
            <div className="h-64 flex flex-col items-center justify-center text-primary/20 gap-4">
              <Maximize2 size={48} strokeWidth={1} />
              <p className="text-[10px] uppercase tracking-widest">Collection currently empty</p>
            </div>
          )}
        </section>
      </main>

      <footer className="bg-primary text-white py-20 mt-20">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-16 border-b border-white/5 pb-20 mb-20">
          <div className="flex flex-col gap-6">
            <h3 className="font-serif text-3xl tracking-widest">AJ SHOWROOM</h3>
            <p className="text-white/40 text-xs leading-relaxed font-light tracking-wide">
              The pinnacle of jewelry artistry since 2005. Bringing the world's most exquisite gems to those who understand that perfection is a journey, not a destination.
            </p>
          </div>
          
          <div className="flex flex-col gap-8">
            <h4 className="text-[10px] uppercase tracking-[0.4em] font-medium">Location</h4>
            <div className="text-white/40 text-xs flex flex-col gap-4 font-light tracking-wide">
              <p>Chandni Chowk, Ratlam</p>
              <p>Madhya Pradesh, India</p>
            </div>
          </div>

          <div className="flex flex-col gap-8">
            <h4 className="text-[10px] uppercase tracking-[0.4em] font-medium">Newsletter</h4>
            <div className="flex gap-4">
              <input 
                type="email" 
                placeholder="EMAIL ADDRESS" 
                className="flex-1 bg-transparent border-b border-white/20 py-2 text-[10px] outline-none focus:border-gold transition-colors"
              />
              <button className="text-[10px] uppercase tracking-widest text-gold font-bold">Join</button>
            </div>
          </div>
        </div>
        
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-8 text-[10px] uppercase tracking-[0.4em] text-white/20">
          <p>© 2026 AJ Showroom. All rights reserved.</p>
          <div className="flex gap-12">
            <a href="#" className="hover:text-gold transition-colors">Privacy</a>
            <a href="#" className="hover:text-gold transition-colors">Terms</a>
            <a href="#" className="hover:text-gold transition-colors">Accessibility</a>
          </div>
        </div>
      </footer>

      <AnimatePresence>
        {selectedItem && (
          <ProductModal 
            item={selectedItem} 
            onClose={() => setSelectedItem(null)} 
            isAdmin={isAdmin}
            onUpdate={updateItem}
            onDelete={deleteItem}
          />
        )}
      </AnimatePresence>

      <LoginModal 
        isOpen={isLoginModalOpen} 
        onClose={() => setIsLoginModalOpen(false)} 
        onManualLogin={() => setIsManualAdmin(true)}
      />

      {isAdmin && <AdminPanel onAdd={addItem} />}
    </div>
  );
}
