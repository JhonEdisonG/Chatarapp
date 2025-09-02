// ===============================
//  Configuración
// ===============================
const supabaseUrl = 'https://mcabeqjyurmiaaataxdx.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1jYWJlcWp5dXJtaWFhYXRheGR4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTY4NDU2NzIsImV4cCI6MjA3MjQyMTY3Mn0.P_P6kyQzzd7iQgZGEIfloWbDQunruTBhuTdQFc1j2Gw';
const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);

// Tipos fijos de materiales (edítalos a tu gusto)
const TIPOS_MATERIALES = [
  'Acero',
  'Aluminio',
  'Cobre',
  'Bronce',
  'Hierro',
  'Plomo',
  'Acero Inoxidable',
  'Cartón',
  'Papel',
  'Plástico',
  'Vidrio',
  'Otros'
];

// ===============================
//  Utilidades UI
// ===============================
function showTab(tabId) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  const el = document.getElementById(tabId);
  if (el) el.classList.add('active');
  if (tabId === 'historial') cargarHistorial();
  if (tabId === 'inventario') cargarInventario();
}
window.showTab = showTab;

function mostrarAlerta(id, tipo, msg) {
  const c = document.getElementById(id);
  if (!c) return;
  c.innerHTML = `<div class="alert ${tipo === 'success' ? 'alert-success' : 'alert-error'}">${msg}</div>`;
  setTimeout(() => (c.innerHTML = ''), 4000);
}

// ===============================
//  Carga inicial de selects/tablas
// ===============================
async function inicializarUI() {
  // Llenar select de tipos
  const selectTipo = document.getElementById('tipo');
  if (selectTipo) {
    selectTipo.innerHTML = TIPOS_MATERIALES.map(t => `<option value="${t}">${t}</option>`).join('');
  }
  await cargarInventario();
  await cargarSelectorSalida();
  await cargarHistorial();
}

async function cargarInventario() {
  const { data, error } = await supabase
    .from('materiales')
    .select('*')
    .order('tipo', { ascending: true });

  if (error) {
    mostrarAlerta('alert-inventario', 'error', 'Error cargando inventario: ' + error.message);
    return;
  }

  const tbody = document.getElementById('cuerpo-tabla');
  if (!tbody) return;
  tbody.innerHTML = '';

  (data || []).forEach(m => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${m.tipo}</td>
      <td>${(+m.peso).toFixed(2)}</td>
      <td>$${(+m.precio_kg).toFixed(2)}</td>
      <td>$${(+m.peso * +m.precio_kg).toFixed(2)}</td>
      <td><button class="btn-delete" onclick="eliminarMaterial(${m.id})">Eliminar</button></td>
    `;
    tbody.appendChild(tr);
  });
}

async function cargarSelectorSalida() {
  const { data, error } = await supabase
    .from('materiales')
    .select('id, tipo, peso')
    .order('tipo', { ascending: true });

  const sel = document.getElementById('material-salida');
  if (!sel) return;

  if (error) {
    sel.innerHTML = `<option value="">(Error cargando materiales)</option>`;
    return;
  }

  sel.innerHTML = `<option value="">Seleccione un material</option>`;
  (data || []).forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = `${m.tipo} (${(+m.peso).toFixed(2)} kg)`;
    sel.appendChild(opt);
  });
}

async function cargarHistorial() {
  const { data, error } = await supabase
    .from('movimientos')
    .select(`
      id, fecha, tipo, cantidad, motivo, material_id, material_tipo,
      material:material_id ( tipo )
    `)
    .order('fecha', { ascending: false })
    .limit(100);

  if (error) {
    mostrarAlerta('alert-historial', 'error', 'Error cargando historial: ' + error.message);
    return;
  }

  const tbody = document.getElementById('tabla-historial');
  if (!tbody) return;
  tbody.innerHTML = '';

  (data || []).forEach(m => {
    const nombreMaterial = (m.material && m.material.tipo) || m.material_tipo || (m.material_id ? `ID ${m.material_id}` : '—');
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${m.id}</td>
      <td>${new Date(m.fecha).toLocaleString()}</td>
      <td>${m.tipo}</td>
      <td>${nombreMaterial}</td>
      <td>${(+m.cantidad).toFixed(2)}</td>
      <td>${m.motivo || ''}</td>
    `;
    tbody.appendChild(tr);
  });
}

// ===============================
//  Validaciones
// ===============================
function validarIngreso(tipo, peso, precio) {
  const errores = [];
  if (!tipo || !TIPOS_MATERIALES.includes(tipo)) errores.push('Seleccione un tipo válido.');
  if (!peso || Number(peso) <= 0) errores.push('El peso debe ser mayor a 0.');
  if (precio == null || Number(precio) < 0) errores.push('El precio por kg no puede ser negativo.');
  return errores;
}

function validarSalida(materialId, cantidad) {
  const errores = [];
  if (!materialId) errores.push('Seleccione un material.');
  if (!cantidad || Number(cantidad) <= 0) errores.push('La cantidad debe ser mayor a 0.');
  return errores;
}

// ===============================
//  Ingresar material
// ===============================
const formIngresar = document.getElementById('form-ingresar');
if (formIngresar) {
  formIngresar.addEventListener('submit', async (e) => {
    e.preventDefault();
    const tipo = document.getElementById('tipo').value;
    const peso = parseFloat(document.getElementById('peso').value);
    const precio = parseFloat(document.getElementById('precio').value);

    const errores = validarIngreso(tipo, peso, precio);
    if (errores.length) {
      mostrarAlerta('alert-ingresar', 'error', errores.join('<br/>'));
      return;
    }

    try {
      const { data: inserted, error: errIns } = await supabase
        .from('materiales')
        .insert([{ tipo, peso, precio_kg: precio }])
        .select('*')
        .single();

      if (errIns) throw errIns;

      const { error: errMov } = await supabase
        .from('movimientos')
        .insert([{
          material_id: inserted.id,
          material_tipo: inserted.tipo, 
          tipo: 'entrada',
          cantidad: peso,
          motivo: 'ingreso',
          fecha: new Date()
        }]);

      if (errMov) throw errMov;

      mostrarAlerta('alert-ingresar', 'success', 'Material ingresado correctamente.');
      formIngresar.reset();
      await cargarInventario();
      await cargarSelectorSalida();
      await cargarHistorial();
    } catch (err) {
      mostrarAlerta('alert-ingresar', 'error', 'Error: ' + err.message);
    }
  });
}

// ===============================
//  Registrar salida
// ===============================
const formSalida = document.getElementById('form-salida');
if (formSalida) {
  formSalida.addEventListener('submit', async (e) => {
    e.preventDefault();
    const materialId = document.getElementById('material-salida').value;
    const cantidad = parseFloat(document.getElementById('cantidad-salida').value);
    const motivo = document.getElementById('motivo').value;

    const errores = validarSalida(materialId, cantidad);
    if (errores.length) {
      mostrarAlerta('alert-salida', 'error', errores.join('<br/>'));
      return;
    }

    try {
      const { data: material, error: errMat } = await supabase
        .from('materiales')
        .select('*')
        .eq('id', materialId)
        .single();
      if (errMat) throw errMat;

      if (!material) throw new Error('Material no encontrado.');
      if (Number(material.peso) < cantidad) {
        mostrarAlerta('alert-salida', 'error', 'Cantidad supera el stock disponible.');
        return;
      }

      const nuevoPeso = Number(material.peso) - cantidad;

      const { error: errMov } = await supabase
        .from('movimientos')
        .insert([{
          material_id: material.id,
          material_tipo: material.tipo,
          tipo: 'salida',
          cantidad,
          motivo,
          fecha: new Date()
        }]);
      if (errMov) throw errMov;

      if (nuevoPeso <= 0) {
        const { error: errDel } = await supabase
          .from('materiales')
          .delete()
          .eq('id', material.id);
        if (errDel) throw errDel;
      } else {
        const { error: errUpd } = await supabase
          .from('materiales')
          .update({ peso: nuevoPeso })
          .eq('id', material.id);
        if (errUpd) throw errUpd;
      }

      mostrarAlerta('alert-salida', 'success', 'Salida registrada correctamente.');
      formSalida.reset();
      await cargarInventario();
      await cargarSelectorSalida();
      await cargarHistorial();
    } catch (err) {
      mostrarAlerta('alert-salida', 'error', 'Error: ' + err.message);
    }
  });
}

// ===============================
//  Eliminar material manual 
// ===============================
async function eliminarMaterial(id) {
  if (!confirm('¿Eliminar este material del inventario?')) return;
  try {
    const { error } = await supabase
      .from('materiales')
      .delete()
      .eq('id', id);
    if (error) throw error;

    mostrarAlerta('alert-inventario', 'success', 'Material eliminado.');
    await cargarInventario();
    await cargarSelectorSalida();
  } catch (err) {
    mostrarAlerta('alert-inventario', 'error', 'Error: ' + err.message);
  }
}
window.eliminarMaterial = eliminarMaterial;

// ===============================
//  Inicio
// ===============================
document.addEventListener('DOMContentLoaded', inicializarUI);
