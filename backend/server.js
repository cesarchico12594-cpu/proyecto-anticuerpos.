const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// "Base de datos" simulada en memoria (dejarla o borrarla porque luego meteremos mas cosasss)
let pacientes = [
  { id: 1, nombre: 'Paciente demo', dni: '00000000A' }
];
let ultimoIdPaciente = 1;

// Endpoint de prueba (borrar si eso...)
app.get('/api/ping', (req, res) => {
  res.json({ mensaje: 'Backend vivo y funcionando (sin MySQL de momento)' });
});

// GET /api/pacientes -> lista todos los pacientes  (READ)
app.get('/api/pacientes', (req, res) => {
  res.json(pacientes);
});

// POST /api/pacientes -> crea un paciente nuevo (CREATE)
app.post('/api/pacientes', (req, res) => {
  const { nombre, dni } = req.body;

  if (!nombre || !dni) {
    return res.status(400).json({ error: 'nombre y dni son obligatorios' });
  }

  ultimoIdPaciente += 1;
  const nuevo = { id: ultimoIdPaciente, nombre, dni };
  pacientes.push(nuevo);

  res.status(201).json(nuevo);
});

// PUT /api/pacientes/:id -> actualizar paciente (UPDATE)
app.put('/api/pacientes/:id', (req, res) => {
  const id = Number(req.params.id);
  const { nombre, dni } = req.body;

  const paciente = pacientes.find(p => p.id === id);
  if (!paciente) {
    return res.status(404).json({ error: 'Paciente no encontrado' });
  }

  if (nombre) paciente.nombre = nombre;
  if (dni) paciente.dni = dni;

  res.json(paciente);
});

// DELETE /api/pacientes/:id -> borrar paciente (DELETE)
app.delete('/api/pacientes/:id', (req, res) => {
  const id = Number(req.params.id);
  const index = pacientes.findIndex(p => p.id === id);

  if (index === -1) {
    return res.status(404).json({ error: 'Paciente no encontrado' });
  }

  const borrado = pacientes.splice(index, 1)[0];
  res.json(borrado);
});

// Reglas del **** panel: índices 0–10 (células 1–11)
const reglasBackend = {
  "Anti-D":  [0,1,2,3,10],
  "Anti-C":  [0,1,4,10],
  "Anti-E":  [2,5],
  "Anti-c":  [2,3,4,5,6,7,8,9],
  "Anti-e":  [0,1,3,4,5,6,7,8,9,10],
  "Anti-Fya":[1,2,7,8,9],
  "Anti-Fyb":[0,2,3,4,5,6,7,9,10],
  "Anti-Jka":[0,1,2,3,5,6,7,9],
  "Anti-Jkb":[2,4,5,6,8,10]
};

function patronDesdeIndicesBackend(indices) {
  const p = new Array(11).fill(0);
  indices.forEach(i => { p[i] = 1; });
  return p;
}

function patronesIgualesBackend(p1, p2) {
  for (let i = 0; i < p1.length; i++) {
    if (p1[i] !== p2[i]) return false;
  }
  return true;
}

app.post('/api/identificar', (req, res) => {
  const panel = req.body.panel; // { c1: "Positivo", ..., c11: "Negativo" }

  if (!panel) {
    return res.status(400).json({ error: 'Falta el panel en la petición' });
  }

  // Convertimos a patrón 0/1 igual que en el frontend
  const patronObs = [];
  for (let i = 1; i <= 11; i++) {
    const clave = "c" + i;
    const val = panel[clave];
    patronObs.push(val === "Positivo" ? 1 : 0);
  }

  const nombres = Object.keys(reglasBackend);

  const individuales = [];
  const mezclas = [];

  // 1) Anticuerpos individuales
  for (const nombre of nombres) {
    const pAc = patronDesdeIndicesBackend(reglasBackend[nombre]);
    if (patronesIgualesBackend(patronObs, pAc)) {
      individuales.push(nombre);
    }
  }

  // 2) Mezclas de 2 anticuerpos
  for (let i = 0; i < nombres.length; i++) {
    for (let j = i + 1; j < nombres.length; j++) {
      const n1 = nombres[i];
      const n2 = nombres[j];
      const p1 = patronDesdeIndicesBackend(reglasBackend[n1]);
      const p2 = patronDesdeIndicesBackend(reglasBackend[n2]);
      const combinado = p1.map((v, idx) => (v || p2[idx]) ? 1 : 0);
      if (patronesIgualesBackend(patronObs, combinado)) {
        mezclas.push(n1 + " + " + n2);
      }
    }
  }

  const respuesta = {
    anticuerpos_exactos: individuales,
    anticuerpos_probables: mezclas,
    comentario: ''
  };

  if (individuales.length === 0 && mezclas.length === 0) {
    respuesta.comentario =
      "El patrón no coincide exactamente con ningún anticuerpo único ni con mezclas simples de dos anticuerpos " +
      "(D, C, E, c, e, Fya, Fyb, Jka, Jkb). Puede tratarse de una mezcla más compleja o de un error en el panel.";
  } else if (individuales.length === 1 && mezclas.length === 0) {
    respuesta.comentario =
      "Patrón estrictamente compatible con un único anticuerpo: " + individuales[0] + ".";
  } else {
    let comentario = "Patrón compatible con varios escenarios de anticuerpos.\n";
    if (individuales.length > 0) {
      comentario += "• Anticuerpos individuales posibles: " + individuales.join(", ") + ".\n";
    }
    if (mezclas.length > 0) {
      comentario += "• Mezclas posibles de dos anticuerpos: " + mezclas.join(" | ") + ".";
    }
    respuesta.comentario = comentario;
  }

  res.json(respuesta);
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Backend escuchando en http://localhost:${PORT}`);
});



