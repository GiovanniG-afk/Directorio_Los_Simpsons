import React, { useState, useEffect, useMemo } from 'react';
import { Search, Filter, X, Plus, Edit2, Trash2, LogIn, LogOut, Info, AlertCircle, Loader2 } from 'lucide-react';

export default function App() {
  // --- ESTADOS DE LA APLICACIÓN ---
  const [isAdmin, setIsAdmin] = useState(false); // Simula el rol de "Usuario Registrado"

  // Datos
  const [apiCharacters, setApiCharacters] = useState([]);
  const [customCharacters, setCustomCharacters] = useState([]); // Personajes creados localmente
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Búsqueda, Filtros y Ordenamiento
  const [searchTerm, setSearchTerm] = useState('');
  const [filterOccupation, setFilterOccupation] = useState('');
  const [sortOrder, setSortOrder] = useState('none');

  // Modal (Formulario)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState(null);
  const [formData, setFormData] = useState({ Nombre: '', Ocupacion: '', Imagen: '', Estado: 'Vivo', Genero: 'Masculino' });

  // 1. Consumir API Pública de Los Simpsons
  useEffect(() => {
    const fetchAPI = async () => {
      try {
        setLoading(true);
        const respuesta = await fetch('https://apisimpsons.fly.dev/api/personajes?limit=650');
        if (!respuesta.ok) throw new Error("La API no respondió correctamente");
        const data = await respuesta.json();
        
        const personajes = data.docs || data; 
        
        const normalizedAPI = personajes.map(p => ({
          _id: p._id || p.id,
          Nombre: p.Nombre,
          Ocupacion: p.Ocupacion,
          Imagen: p.Imagen,
          Estado: p.Estado,
          Genero: p.Genero,
          isCustom: false
        }));
        
        setApiCharacters(normalizedAPI);
        setError('');
      } catch (err) {
        console.error("Error fetching API:", err);
        setError('No se pudo conectar con la API de Los Simpsons.');
      } finally {
        setLoading(false);
      }
    };
    fetchAPI();
  }, []);

  // --- LÓGICA DERIVADA ---
  const allCharacters = useMemo(() => {
    return [...customCharacters, ...apiCharacters];
  }, [customCharacters, apiCharacters]);

  const ocupacionesUnicas = useMemo(() => {
    const ocupaciones = allCharacters.map(c => c.Ocupacion).filter(Boolean);
    return [...new Set(ocupaciones)].sort();
  }, [allCharacters]);

  const filteredCharacters = useMemo(() => {
    let result = [...allCharacters];

    if (searchTerm) {
      result = result.filter(c => 
        c.Nombre.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    if (filterOccupation) {
      result = result.filter(c => c.Ocupacion === filterOccupation);
    }
    if (sortOrder === 'asc') {
      result.sort((a, b) => a.Nombre.localeCompare(b.Nombre));
    } else if (sortOrder === 'desc') {
      result.sort((a, b) => b.Nombre.localeCompare(a.Nombre));
    }
    return result;
  }, [allCharacters, searchTerm, filterOccupation, sortOrder]);

  // --- MANEJADORES DE EVENTOS ---
  const handleOpenModal = (character = null) => {
    if (character) {
      setEditingCharacter(character);
      setFormData({
        Nombre: character.Nombre || '',
        Ocupacion: character.Ocupacion || '',
        Imagen: character.Imagen || '',
        Estado: character.Estado || 'Vivo',
        Genero: character.Genero || 'Masculino'
      });
    } else {
      setEditingCharacter(null);
      setFormData({ Nombre: '', Ocupacion: '', Imagen: '', Estado: 'Vivo', Genero: 'Masculino' });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingCharacter(null);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSaveCharacter = (e) => {
    e.preventDefault();
    if (editingCharacter) {
      setCustomCharacters(prev => prev.map(c => 
        c._id === editingCharacter._id ? { ...formData, _id: c._id, isCustom: true } : c
      ));
    } else {
      const newCharacter = { ...formData, _id: Date.now().toString(), isCustom: true };
      setCustomCharacters(prev => [newCharacter, ...prev]);
    }
    handleCloseModal();
  };

  const handleDeleteCharacter = (id) => {
    setCustomCharacters(prev => prev.filter(c => c._id !== id));
  };

  // --- RENDERIZADO ---
  return (
    <div className="min-h-screen bg-[#F5F5F5] font-sans text-gray-800">
      <header className="bg-[#FED90F] border-b-8 border-[#00AEEF] p-4 sticky top-0 z-10 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center border-4 border-black font-black text-2xl">
              🍩
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tighter uppercase text-black">
              Directorio Simpsons
            </h1>
          </div>
          
          <button 
            onClick={() => setIsAdmin(!isAdmin)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
              isAdmin ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-white text-black hover:bg-gray-100'
            }`}
          >
            {isAdmin ? <><LogOut size={18} /> Cerrar Sesión Admin</> : <><LogIn size={18} /> Ingreso Empleado TV</>}
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8">
        {error && (
          <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-6 rounded shadow-sm flex items-start gap-3">
            <AlertCircle className="shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        <div className="bg-white p-4 rounded-xl shadow-sm border-2 border-gray-200 mb-8 flex flex-col md:flex-row gap-4 flex-wrap items-end">
          <div className="flex-1 min-w-[250px]">
            <label className="block text-sm font-bold text-gray-700 mb-1">Buscar Personaje</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input 
                type="text" placeholder="Ej. Homero, Marge..." value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-10 py-3 rounded-lg border-2 border-gray-300 focus:border-[#00AEEF] focus:outline-none"
              />
              {searchTerm && (
                <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-red-500">
                  <X size={20} />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 min-w-[200px]">
             <label className="block text-sm font-bold text-gray-700 mb-1">Filtrar por Ocupación</label>
             <div className="relative">
               <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
               <select value={filterOccupation} onChange={(e) => setFilterOccupation(e.target.value)}
                 className="w-full pl-10 pr-4 py-3 rounded-lg border-2 border-gray-300 focus:border-[#00AEEF] focus:outline-none bg-white">
                 <option value="">Todas las ocupaciones</option>
                 {ocupacionesUnicas.map(oc => <option key={oc} value={oc}>{oc}</option>)}
               </select>
             </div>
          </div>

          <div className="w-full md:w-auto">
             <label className="block text-sm font-bold text-gray-700 mb-1">Ordenar</label>
             <select value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}
               className="w-full md:w-36 px-4 py-3 rounded-lg border-2 border-gray-300 focus:border-[#00AEEF] focus:outline-none bg-white">
               <option value="none">Por Defecto</option>
               <option value="asc">A - Z</option>
               <option value="desc">Z - A</option>
             </select>
          </div>

          {isAdmin && (
            <button onClick={() => handleOpenModal()} className="w-full md:w-auto bg-[#00AEEF] hover:bg-[#0089bd] text-white px-6 py-3 rounded-lg font-bold flex items-center justify-center gap-2 border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
              <Plus size={20} /> Nuevo
            </button>
          )}
        </div>

        <div className="mb-4 flex items-center justify-between text-gray-600 font-semibold bg-[#FED90F]/20 p-3 rounded-lg border border-[#FED90F]">
           <span>Mostrando {filteredCharacters.length} resultados {searchTerm && ` para "${searchTerm}"`}</span>
           {isAdmin && <span className="text-sm bg-black text-white px-2 py-1 rounded">Modo Edición Activo</span>}
        </div>

        {loading && apiCharacters.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500">
            <Loader2 className="animate-spin mb-4 text-[#00AEEF]" size={48} />
            <p className="font-bold text-lg">Cargando ciudadanos de Springfield...</p>
          </div>
        ) : filteredCharacters.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl border-2 border-dashed border-gray-300">
            <div className="text-6xl mb-4">🍩</div>
            <h3 className="text-2xl font-black text-gray-700 mb-2">¡Ay, caramba!</h3>
            <p className="text-gray-500">No se encontraron personajes con esos filtros.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredCharacters.map((personaje) => (
              <PersonajeCard key={personaje._id} personaje={personaje} isAdmin={isAdmin}
                onEdit={() => handleOpenModal(personaje)} onDelete={() => handleDeleteCharacter(personaje._id)} />
            ))}
          </div>
        )}
      </main>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl border-4 border-black">
            <div className="bg-[#FED90F] p-4 border-b-4 border-black flex justify-between items-center">
              <h2 className="text-2xl font-black text-black uppercase">{editingCharacter ? 'Editar Personaje' : 'Nuevo Personaje'}</h2>
              <button onClick={handleCloseModal} className="text-black hover:bg-black/10 p-1 rounded-full"><X size={24} /></button>
            </div>
            <form onSubmit={handleSaveCharacter} className="p-6 space-y-4">
              <div><label className="block text-sm font-bold text-gray-700 mb-1">Nombre *</label><input required type="text" name="Nombre" value={formData.Nombre} onChange={handleFormChange} className="w-full p-2 border-2 border-gray-300 rounded focus:border-[#00AEEF]" /></div>
              <div><label className="block text-sm font-bold text-gray-700 mb-1">URL de Imagen</label><input type="url" name="Imagen" value={formData.Imagen} onChange={handleFormChange} className="w-full p-2 border-2 border-gray-300 rounded focus:border-[#00AEEF]" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm font-bold text-gray-700 mb-1">Ocupación</label><input type="text" name="Ocupacion" value={formData.Ocupacion} onChange={handleFormChange} className="w-full p-2 border-2 border-gray-300 rounded focus:border-[#00AEEF]" /></div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Género</label>
                  <select name="Genero" value={formData.Genero} onChange={handleFormChange} className="w-full p-2 border-2 border-gray-300 rounded focus:border-[#00AEEF] bg-white">
                    <option value="Masculino">Masculino</option><option value="Femenino">Femenino</option><option value="Otro">Otro</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Estado</label>
                <select name="Estado" value={formData.Estado} onChange={handleFormChange} className="w-full p-2 border-2 border-gray-300 rounded focus:border-[#00AEEF] bg-white">
                  <option value="Vivo">Vivo</option><option value="Fallecido">Fallecido</option><option value="Desconocido">Desconocido</option>
                </select>
              </div>
              <div className="pt-4 flex gap-3 justify-end border-t border-gray-100">
                <button type="button" onClick={handleCloseModal} className="px-4 py-2 font-bold text-gray-600 hover:bg-gray-100 rounded">Cancelar</button>
                <button type="submit" className="px-6 py-2 bg-[#00AEEF] text-white font-bold rounded shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] border-2 border-black hover:bg-[#0089bd]">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function PersonajeCard({ personaje, isAdmin, onEdit, onDelete }) {
  const defaultImage = "https://upload.wikimedia.org/wikipedia/en/0/0d/Simpsons_FamilyPicture.png";
  
  return (
    <div className="bg-white rounded-xl overflow-hidden shadow-md border-2 border-gray-200 hover:border-[#FED90F] hover:shadow-xl transition-all duration-300 group flex flex-col h-full relative">
      {personaje.isCustom && <span className="absolute top-2 left-2 bg-purple-500 text-white text-[10px] font-bold px-2 py-1 rounded-full z-10 border border-black shadow-sm">Comunidad</span>}
      <div className="h-48 bg-gray-50 flex items-center justify-center p-4 relative overflow-hidden border-b-2 border-gray-100">
        <img src={personaje.Imagen || defaultImage} alt={personaje.Nombre} onError={(e) => { e.target.onerror = null; e.target.src = defaultImage; }} className="max-h-full max-w-full object-contain drop-shadow-md group-hover:scale-110 transition-transform duration-300" />
      </div>
      <div className="p-4 flex-1 flex flex-col">
        <h2 className="text-xl font-black text-black leading-tight mb-1">{personaje.Nombre}</h2>
        <div className="mt-2 space-y-1.5 text-sm text-gray-600 flex-1">
          <p className="flex items-start gap-1"><span className="font-bold min-w-[80px]">Ocupación:</span> <span className="line-clamp-2">{personaje.Ocupacion || 'Desconocida'}</span></p>
          <p className="flex items-center gap-1"><span className="font-bold min-w-[80px]">Estado:</span> 
            <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${personaje.Estado === 'Vivo' ? 'bg-green-100 text-green-700' : personaje.Estado === 'Fallecido' ? 'bg-gray-200 text-gray-700' : 'bg-yellow-100 text-yellow-700'}`}>
              {personaje.Estado || 'Desconocido'}
            </span>
          </p>
          <p className="flex items-center gap-1"><span className="font-bold min-w-[80px]">Género:</span> <span>{personaje.Genero || '-'}</span></p>
        </div>
      </div>
      {isAdmin && personaje.isCustom && (
        <div className="bg-gray-100 p-2 border-t-2 border-gray-200 flex justify-end gap-2">
          <button onClick={onEdit} className="p-1.5 bg-blue-100 text-blue-600 rounded hover:bg-blue-200" title="Editar"><Edit2 size={16} /></button>
          <button onClick={() => { if (window.confirm(`¿Eliminar a ${personaje.Nombre}?`)) onDelete(); }} className="p-1.5 bg-red-100 text-red-600 rounded hover:bg-red-200" title="Eliminar"><Trash2 size={16} /></button>
        </div>
      )}
      {isAdmin && !personaje.isCustom && (
        <div className="bg-gray-50 p-2 border-t-2 border-gray-100 text-center">
          <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center justify-center gap-1"><Info size={10} /> Oficial de API</span>
        </div>
      )}
    </div>
  );
}