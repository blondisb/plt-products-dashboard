import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Menu, TrendingUp } from 'lucide-react';

interface PriceData {
  Producto: string;
  Precio_unitario_proovedor: number;
  fecha: string;
  proveedor?: string;
}

interface Product {
  id: string;
  name: string;
}

// Configuración de Supabase desde variables de entorno inyectadas en runtime
declare global {
  interface Window {
    _env_: {
      REACT_APP_SUPABASE_URL: string;
      REACT_APP_SUPABASE_ANON_KEY: string;
    };
  }
}

const SUPABASE_URL = window._env_?.REACT_APP_SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = window._env_?.REACT_APP_SUPABASE_ANON_KEY || process.env.REACT_APP_SUPABASE_ANON_KEY || '';


const App = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<string>('');
  const [priceHistory, setPriceHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');

  // Función para hacer requests a Supabase usando fetch
  const supabaseRequest = async (table: string, params: any = {}) => {
    const { select = '*', eq, order } = params;
    
    let url = `${SUPABASE_URL}/rest/v1/${table}?select=${select}`;
    
    if (eq) {
      url += `&${eq.field}=eq.${encodeURIComponent(eq.value)}`;
    }
    
    if (order) {
      url += `&order=${order}`;
    }

    const response = await fetch(url, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`Error: ${response.status}`);
    }

    return response.json();
  };

  // Cargar lista de productos únicos
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setError('');
        const data = await supabaseRequest('products_historical', {
          select: 'product_name',
          order: 'product_name'
        });

        // Obtener productos únicos
        const uniqueProducts = Array.from(
          new Set(data.map((item: any) => item.Producto))
        ).map((product, index) => ({
          id: String(index),
          name: product as string
        }));

        setProducts(uniqueProducts);
        if (uniqueProducts.length > 0) {
          setSelectedProduct(uniqueProducts[0].name);
        }
      } catch (err) {
        console.error('Error cargando productos:', err);
        setError('Error al cargar productos. Verifica tus credenciales de Supabase.');
      }
    };

    fetchProducts();
  }, []);

  // Cargar historial de precios cuando cambia el producto seleccionado
  useEffect(() => {
    if (!selectedProduct) return;

    const fetchPriceHistory = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await supabaseRequest('products_historical', {
          select: '*',
          eq: { field: 'product_name', value: selectedProduct },
          order: 'fecha'
        });

        // Agrupar por proveedor si existe ese campo, sino crear identificador único
        const groupedData: { [key: string]: any[] } = {};
        const providerMap = new Map<string, string>();
        let providerCounter = 1;
        
        data.forEach((item: PriceData) => {
          let proveedor = item.proveedor || '';
          
          // Si no hay campo proveedor o está vacío, crear uno único basado en el precio inicial
          if (!proveedor) {
            const key = `${item.Precio_unitario_proovedor}-${item.fecha}`;
            if (!providerMap.has(key)) {
              providerMap.set(key, `Proveedor ${providerCounter}`);
              providerCounter++;
            }
            proveedor = providerMap.get(key) || `Proveedor ${providerCounter}`;
          }
          
          if (!groupedData[proveedor]) {
            groupedData[proveedor] = [];
          }
          groupedData[proveedor].push(item);
        });

        // Transformar datos para el gráfico
        const allDates = Array.from(
          new Set(data.map((item: PriceData) => item.fecha))
        ).sort();

        const chartData = allDates.map(date => {
          const dataPoint: any = { fecha: new Date(date as string).toLocaleDateString('es-CO') };
          
          Object.keys(groupedData).forEach(proveedor => {
            const record = groupedData[proveedor].find((item: PriceData) => item.fecha === date);
            if (record) {
              dataPoint[proveedor] = record.Precio_unitario_proovedor;
            }
          });
          
          return dataPoint;
        });

        setPriceHistory(chartData);
      } catch (err) {
        console.error('Error cargando historial:', err);
        setError('Error al cargar el historial de precios.');
      } finally {
        setLoading(false);
      }
    };

    fetchPriceHistory();
  }, [selectedProduct]);

  // Colores para las líneas
  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

  // Obtener proveedores únicos para las líneas
  const providers = priceHistory.length > 0 
    ? Object.keys(priceHistory[0]).filter(key => key !== 'fecha')
    : [];

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <div
        className={`${
          sidebarOpen ? 'w-64' : 'w-0'
        } bg-gray-900 text-white transition-all duration-300 overflow-hidden`}
      >
        <div className="p-6">
          <div className="flex items-center gap-2 mb-8">
            <TrendingUp className="w-8 h-8" />
            <h1 className="text-xl font-bold">Price Monitor</h1>
          </div>
          
          <nav className="space-y-2">
            <a
              href="#"
              className="block px-4 py-2 rounded bg-gray-800 hover:bg-gray-700 transition"
            >
              Dashboard
            </a>
            <a
              href="#"
              className="block px-4 py-2 rounded hover:bg-gray-800 transition"
            >
              Productos
            </a>
            <a
              href="#"
              className="block px-4 py-2 rounded hover:bg-gray-800 transition"
            >
              Proveedores
            </a>
            <a
              href="#"
              className="block px-4 py-2 rounded hover:bg-gray-800 transition"
            >
              Configuración
            </a>
          </nav>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white shadow-sm">
          <div className="flex items-center justify-between px-6 py-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded hover:bg-gray-100 transition"
            >
              <Menu className="w-6 h-6" />
            </button>
            <h2 className="text-2xl font-semibold text-gray-800">
              Comparación de Precios
            </h2>
            <div className="w-10"></div>
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="flex-1 overflow-auto p-6">
          <div className="max-w-7xl mx-auto">
            {error && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
                {error}
              </div>
            )}

            {/* Selector de Producto */}
            <div className="bg-white rounded-lg shadow p-6 mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Seleccionar Producto
              </label>
              <select
                value={selectedProduct}
                onChange={(e) => setSelectedProduct(e.target.value)}
                className="w-full md:w-96 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={products.length === 0}
              >
                {products.length === 0 ? (
                  <option>Cargando productos...</option>
                ) : (
                  products.map((product) => (
                    <option key={product.id} value={product.name}>
                      {product.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Gráfica */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">
                Historial de Precios - {selectedProduct}
              </h3>
              
              {loading ? (
                <div className="flex items-center justify-center h-96">
                  <div className="text-gray-500">Cargando datos...</div>
                </div>
              ) : priceHistory.length > 0 ? (
                <ResponsiveContainer width="100%" height={400}>
                  <LineChart data={priceHistory}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="fecha" 
                      angle={-45}
                      textAnchor="end"
                      height={80}
                    />
                    <YAxis 
                      label={{ value: 'Precio ($)', angle: -90, position: 'insideLeft' }}
                    />
                    <Tooltip />
                    <Legend />
                    {providers.map((provider, index) => (
                      <Line
                        key={provider}
                        type="monotone"
                        dataKey={provider}
                        stroke={colors[index % colors.length]}
                        strokeWidth={2}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-96">
                  <div className="text-gray-500">
                    {selectedProduct ? 'No hay datos disponibles para este producto' : 'Selecciona un producto'}
                  </div>
                </div>
              )}
            </div>

            {/* Estadísticas */}
            {priceHistory.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                {providers.map((provider, index) => {
                  const prices = priceHistory
                    .map(d => d[provider])
                    .filter(p => p !== undefined);
                  const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
                  const minPrice = Math.min(...prices);
                  const maxPrice = Math.max(...prices);

                  return (
                    <div key={provider} className="bg-white rounded-lg shadow p-4">
                      <h4 className="font-semibold text-gray-700 mb-2">{provider}</h4>
                      <div className="space-y-1 text-sm">
                        <p className="text-gray-600">
                          Promedio: <span className="font-medium">${avgPrice.toFixed(2)}</span>
                        </p>
                        <p className="text-gray-600">
                          Mínimo: <span className="font-medium text-green-600">${minPrice.toFixed(2)}</span>
                        </p>
                        <p className="text-gray-600">
                          Máximo: <span className="font-medium text-red-600">${maxPrice.toFixed(2)}</span>
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;