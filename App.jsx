import React, { useState, useEffect, useMemo } from 'react';
import { Search, Filter, X, Plus, Edit2, Trash2, LogIn, LogOut, Info, AlertCircle, Loader2 } from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithCustomToken, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';

// --- CONFIGURACIÓN DE FIREBASE ---
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

export default function App() {
  // --- ESTADOS DE LA APLICACIÓN ---
  // Autenticación y Permisos
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false); // Simula el rol de "Usuario Registrado/Autorizado"

  // Datos
  const [apiCharacters, setApiCharacters] = useState([]);
  const [dbCharacters, setDbCharacters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Búsqueda, Filtros y Ordenamiento
  const [searchTerm, setSearchTerm] = useState('');
  const [filterOccupation, setFilterOccupation] = useState('');
  const [sortOrder, setSortOrder] = useState('none'); // 'none', 'asc', 'desc'

  // Modal (Formulario de agregar/editar)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState(null);
  const [formData, setFormData] = useState({ Nombre: '', Ocupacion: '', Imagen: '', Estado: '', Genero: '' });

  // --- EFECTOS (Lógica de inicio) ---

  // 1. Inicializar Autenticación
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Error de autenticación:", err);
        setError("Error al conectar con el servidor de autenticación.");
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  // 2. Consumir API Pública de Los Simpsons (Paso 4 de la pauta)
  useEffect(() => {
    const fetchAPI = async () => {
      try {
        setLoading(true);
        // Ampliamos el límite a 650 para traer todos los personajes de la API oficial
        const respuesta = await fetch('https://apisimpsons.fly.dev/api/personajes?limit=650');
        if (!respuesta.ok) throw new Error("La API no respondió correctamente");
        const data = await respuesta.json();
        
        // La API devuelve un objeto con la propiedad "docs" que contiene el arreglo
        const personajes = data.docs || data; 
        
        // Normalizamos los datos de la API para asegurarnos que tengan las propiedades correctas
        const normalizedAPI = personajes.map(p => ({
          _id: p._id || p.id,
          Nombre: p.Nombre,
          Ocupacion: p.Ocupacion,
          Imagen: p.Imagen,
          Estado: p.Estado,
          Genero: p.Genero,
          isCustom: false // Identificador para saber que viene de la API y no es editable
        }));
        
        setApiCharacters(normalizedAPI);
        setError('');
      } catch (err) {
        console.error("Error fetching API:", err);
        setError('No se pudo conectar con la API de Los Simpsons. Mostrando solo personajes locales si existen.');
      } finally {
        setLoading(false);
      }
    };
    fetchAPI();
  }, []);

  // 3. Consumir Datos de Firestore (Personajes agregados por usuarios)
  useEffect(() => {
    if (!user) return;
    
    // Regla 1: Usar la ruta estricta de Firestore para datos públicos
    const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'simpsons_directory');
    
    const unsubscribe = onSnapshot(colRef, (snapshot) => {
      const customData = snapshot.docs.map(doc => ({
        _id: doc.id, // Usamos el ID de Firebase
        ...doc.data(),
        isCustom: true // Permite edición/eliminación
      }));
      setDbCharacters(customData);
    }, (err) => {
      console.error("Error de Firestore:", err);
      setError("Error al cargar los personajes personalizados.");
    });

    return () => unsubscribe();
  }, [user]);


  // --- LÓGICA DERIVADA (Búsqueda, Filtro, Ordenamiento - Pasos 7 y Desafíos) ---
  
  // Lista única combinando API y Base de datos
  const allCharacters = useMemo(() => {
    return [...dbCharacters, ...apiCharacters];
  }, [dbCharacters, apiCharacters]);

  // Extraer ocupaciones únicas para el filtro
  const ocupacionesUnicas = useMemo(() => {
    const ocupaciones = allCharacters.map(c => c.Ocupacion).filter(Boolean);
    return [...new Set(ocupaciones)].sort();
  }, [allCharacters]);

  // Aplicar filtros y orden
  const filteredCharacters = useMemo(() => {
    let result = [...allCharacters];

    // Búsqueda por nombre (includes)
    if (searchTerm) {
      result = result.filter(c => 
        c.Nombre.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filtro por ocupación
    if (filterOccupation) {
      result = result.filter(c => c.Ocupacion === filterOccupation);
    }

    // Ordenamiento alfabético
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
        Estado: character.Estado || '',
        Genero: character.Genero || ''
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

  const handleSaveCharacter = async (e) => {
    e.preventDefault();
    if (!user) return;

    try {
      const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'simpsons_directory');
      
      if (editingCharacter) {
        // Actualizar existente
        const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'simpsons_directory', editingCharacter._id);
        await updateDoc(docRef, formData);
      } else {
        // Crear nuevo
        await addDoc(colRef, {
          ...formData,
          createdAt: new Date().toISOString(),
          createdBy: user.uid
        });
      }
      handleCloseModal();
    } catch (err) {
      console.error("Error guardando personaje:", err);
      alert("Hubo un error al guardar el personaje.");
    }
  };

  const handleDeleteCharacter = async (id) => {
    if (!user) return;
    try {
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'simpsons_directory', id);
      await deleteDoc(docRef);
    } catch (err) {
      console.error("Error eliminando personaje:", err);
      alert("No se pudo eliminar el personaje.");
    }
  };

  const toggleAdmin = () => {
    setIsAdmin(!isAdmin);
  };


  // --- RENDERIZADO ---
  return (
    <div className="min-h-screen bg-[#F5F5F5] font-sans text-gray-800">
      
      {/* HEADER (Colores Simpson: Amarillo y Azul) */}
      <header className="bg-[#FED90F] border-b-8 border-[#00AEEF] p-4 sticky top-0 z-10 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center border-4 border-black font-black text-2xl overflow-hidden shadow-sm">
              🍩
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tighter uppercase text-black drop-shadow-sm">
              Directorio Simpsons
            </h1>
          </div>
          
          <button 
            onClick={toggleAdmin}
            className={`flex items-center gap-2 px-4 py-2 rounded-full font-bold transition-all border-2 border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
              isAdmin ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-white text-black hover:bg-gray-100'
            }`}
          >
            {isAdmin ? (
              <><LogOut size={18} /> Cerrar Sesión Admin</>
            ) : (
              <><LogIn size={18} /> Ingreso Empleado TV</>
            )}
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8">
        
        {/* Manejo de Errores (Paso 8) */}
        {error && (
          <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-6 rounded shadow-sm flex items-start gap-3">
            <AlertCircle className="shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        {/* CONTROLES: Búsqueda, Filtros y Desafíos */}
        <div className="bg-white p-4 rounded-xl shadow-sm border-2 border-gray-200 mb-8 flex flex-col md:flex-row gap-4 flex-wrap items-end">
          
          {/* Input Controlado (Paso 7) */}
          <div className="flex-1 min-w-[250px]">
            <label className="block text-sm font-bold text-gray-700 mb-1">Buscar Personaje</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input 
                type="text"
                placeholder="Ej. Homero, Marge..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-10 py-3 rounded-lg border-2 border-gray-300 focus:border-[#00AEEF] focus:outline-none transition-colors"
              />
              {/* Botón limpiar búsqueda (Desafío) */}
              {searchTerm && (
                <button 
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-red-500"
                >
                  <X size={20} />
                </button>
              )}
            </div>
          </div>

          {/* Filtro por Ocupación (Desafío) */}
          <div className="flex-1 min-w-[200px]">
             <label className="block text-sm font-bold text-gray-700 mb-1">Filtrar por Ocupación</label>
             <div className="relative">
               <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
               <select
                 value={filterOccupation}
                 onChange={(e) => setFilterOccupation(e.target.value)}
                 className="w-full pl-10 pr-4 py-3 rounded-lg border-2 border-gray-300 focus:border-[#00AEEF] focus:outline-none appearance-none bg-white"
               >
                 <option value="">Todas las ocupaciones</option>
                 {ocupacionesUnicas.map(oc => (
                   <option key={oc} value={oc}>{oc}</option>
                 ))}
               </select>
             </div>
          </div>

          {/* Ordenar Alfabéticamente (Desafío) */}
          <div className="w-full md:w-auto">
             <label className="block text-sm font-bold text-gray-700 mb-1">Ordenar</label>
             <select
               value={sortOrder}
               onChange={(e) => setSortOrder(e.target.value)}
               className="w-full md:w-36 px-4 py-3 rounded-lg border-2 border-gray-300 focus:border-[#00AEEF] focus:outline-none bg-white"
             >
               <option value="none">Por Defecto</option>
               <option value="asc">A - Z</option>
               <option value="desc">Z - A</option>
             </select>
          </div>

          {/* Botón Agregar (Solo Admin) */}
          {isAdmin && (
            <button
              onClick={() => handleOpenModal()}
              className="w-full md:w-auto bg-[#00AEEF] hover:bg-[#0089bd] text-white px-6 py-3 rounded-lg font-bold flex items-center justify-center gap-2 border-2 border-black shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition-transform active:translate-y-1 active:shadow-none"
            >
              <Plus size={20} /> Nuevo
            </button>
          )}
        </div>

        {/* Contador de personajes (Desafío) */}
        <div className="mb-4 flex items-center justify-between text-gray-600 font-semibold bg-[#FED90F]/20 p-3 rounded-lg border border-[#FED90F]">
           <span>
             Mostrando {filteredCharacters.length} {filteredCharacters.length === 1 ? 'resultado' : 'resultados'}
             {searchTerm && ` para "${searchTerm}"`}
           </span>
           {isAdmin && <span className="text-sm bg-black text-white px-2 py-1 rounded">Modo Edición Activo</span>}
        </div>

        {/* ZONA DE RESULTADOS (Paso 6) */}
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
            <button 
              onClick={() => { setSearchTerm(''); setFilterOccupation(''); }}
              className="mt-4 text-[#00AEEF] font-bold hover:underline"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {/* Recorrer datos usando map() */}
            {filteredCharacters.map((personaje) => (
              <PersonajeCard 
                key={personaje._id} 
                personaje={personaje} 
                isAdmin={isAdmin}
                onEdit={() => handleOpenModal(personaje)}
                onDelete={() => handleDeleteCharacter(personaje._id)}
              />
            ))}
          </div>
        )}

      </main>

      {/* MODAL DE FORMULARIO (Agregar/Editar) */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl border-4 border-black">
            <div className="bg-[#FED90F] p-4 border-b-4 border-black flex justify-between items-center">
              <h2 className="text-2xl font-black text-black uppercase">
                {editingCharacter ? 'Editar Personaje' : 'Nuevo Personaje'}
              </h2>
              <button onClick={handleCloseModal} className="text-black hover:bg-black/10 p-1 rounded-full">
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handleSaveCharacter} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Nombre *</label>
                <input required type="text" name="Nombre" value={formData.Nombre} onChange={handleFormChange}
                  className="w-full p-2 border-2 border-gray-300 rounded focus:border-[#00AEEF] focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">URL de Imagen</label>
                <input type="url" name="Imagen" value={formData.Imagen} onChange={handleFormChange} placeholder="https://..."
                  className="w-full p-2 border-2 border-gray-300 rounded focus:border-[#00AEEF] focus:outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Ocupación</label>
                  <input type="text" name="Ocupacion" value={formData.Ocupacion} onChange={handleFormChange}
                    className="w-full p-2 border-2 border-gray-300 rounded focus:border-[#00AEEF] focus:outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Género</label>
                  <select name="Genero" value={formData.Genero} onChange={handleFormChange}
                    className="w-full p-2 border-2 border-gray-300 rounded focus:border-[#00AEEF] focus:outline-none bg-white">
                    <option value="Masculino">Masculino</option>
                    <option value="Femenino">Femenino</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Estado</label>
                <select name="Estado" value={formData.Estado} onChange={handleFormChange}
                  className="w-full p-2 border-2 border-gray-300 rounded focus:border-[#00AEEF] focus:outline-none bg-white">
                  <option value="Vivo">Vivo</option>
                  <option value="Fallecido">Fallecido</option>
                  <option value="Desconocido">Desconocido</option>
                </select>
              </div>

              <div className="pt-4 flex gap-3 justify-end border-t border-gray-100">
                <button type="button" onClick={handleCloseModal} className="px-4 py-2 font-bold text-gray-600 hover:bg-gray-100 rounded">
                  Cancelar
                </button>
                <button type="submit" className="px-6 py-2 bg-[#00AEEF] text-white font-bold rounded shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] border-2 border-black hover:bg-[#0089bd] transition-colors">
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


// --- COMPONENTE TARJETA (Paso 6) ---
// Extraído para mantener el código limpio y reutilizable
function PersonajeCard({ personaje, isAdmin, onEdit, onDelete }) {
  // Manejo de imagen por defecto si la URL falla o está vacía
  const defaultImage = "https://upload.wikimedia.org/wikipedia/en/0/0d/Simpsons_FamilyPicture.png";
  
  return (
    <div className="bg-white rounded-xl overflow-hidden shadow-md border-2 border-gray-200 hover:border-[#FED90F] hover:shadow-xl transition-all duration-300 group flex flex-col h-full relative">
      
      {/* Etiqueta para diferenciar personajes oficiales de la API y los creados por la comunidad */}
      {personaje.isCustom && (
        <span className="absolute top-2 left-2 bg-purple-500 text-white text-[10px] font-bold px-2 py-1 rounded-full z-10 border border-black shadow-sm">
          Comunidad
        </span>
      )}

      {/* Contenedor de Imagen */}
      <div className="h-48 bg-gray-50 flex items-center justify-center p-4 relative overflow-hidden border-b-2 border-gray-100">
        <img 
          src={personaje.Imagen || defaultImage} 
          alt={personaje.Nombre}
          onError={(e) => { e.target.onerror = null; e.target.src = defaultImage; }}
          className="max-h-full max-w-full object-contain drop-shadow-md group-hover:scale-110 transition-transform duration-300"
        />
      </div>

      {/* Información */}
      <div className="p-4 flex-1 flex flex-col">
        <h2 className="text-xl font-black text-black leading-tight mb-1">{personaje.Nombre}</h2>
        
        <div className="mt-2 space-y-1.5 text-sm text-gray-600 flex-1">
          <p className="flex items-start gap-1">
            <span className="font-bold min-w-[80px]">Ocupación:</span> 
            <span className="line-clamp-2">{personaje.Ocupacion || 'Desconocida'}</span>
          </p>
          <p className="flex items-center gap-1">
            <span className="font-bold min-w-[80px]">Estado:</span> 
            <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
              personaje.Estado === 'Vivo' ? 'bg-green-100 text-green-700' : 
              personaje.Estado === 'Fallecido' ? 'bg-gray-200 text-gray-700' : 'bg-yellow-100 text-yellow-700'
            }`}>
              {personaje.Estado || 'Desconocido'}
            </span>
          </p>
          <p className="flex items-center gap-1">
            <span className="font-bold min-w-[80px]">Género:</span> 
            <span>{personaje.Genero || '-'}</span>
          </p>
        </div>
      </div>

      {/* Controles de Administración (Solo visibles si es admin Y es un personaje customizado) */}
      {isAdmin && personaje.isCustom && (
        <div className="bg-gray-100 p-2 border-t-2 border-gray-200 flex justify-end gap-2">
          <button 
            onClick={onEdit}
            className="p-1.5 bg-blue-100 text-blue-600 rounded hover:bg-blue-200 transition-colors"
            title="Editar"
          >
            <Edit2 size={16} />
          </button>
          <button 
            onClick={() => {
              if (window.confirm(`¿Estás seguro de que quieres eliminar a ${personaje.Nombre}?`)) {
                onDelete();
              }
            }}
            className="p-1.5 bg-red-100 text-red-600 rounded hover:bg-red-200 transition-colors"
            title="Eliminar"
          >
            <Trash2 size={16} />
          </button>
        </div>
      )}
      
      {/* Mensaje sutil si es admin pero no puede editar (es de la API oficial) */}
      {isAdmin && !personaje.isCustom && (
        <div className="bg-gray-50 p-2 border-t-2 border-gray-100 text-center">
          <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center justify-center gap-1">
            <Info size={10} /> Oficial de API (Solo Lectura)
          </span>
        </div>
      )}
    </div>
  );
}