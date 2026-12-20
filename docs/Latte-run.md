# ESPECIFICACIÓN TÉCNICA Y DE DISEÑO: "LATTE RUN"

## 1. VISIÓN GENERAL DEL PROYECTO
* **Nombre del juego:** Latte Run
* **Género:** Gestión de Tiempo (Time Management) estilo *Diner Dash 2* + Progresión Incremental (Idle/Active Hybrid).
* **Temática y Evolución:** El jugador comienza en una cafetería de barrio manual y, mediante ingresos y mejoras tecnológicas, transforma el local progresivamente en una cafetería de especialidad y finalmente en un **Cyber Coffee** futurista y automatizado.
* **Protagonista:** El personaje principal es el **Barista**, cuyo nombre (`barista_name`) es elegido por el jugador al iniciar la partida en la pantalla de inicio (por defecto: "Barista").

---

## 2. ARQUITECTURA DEL PROTAGONISTA (EL BARISTA)
El personaje (`barista_name`) no usa físicas realistas (sin gravedad, inercia ni colisiones con rebote). Se mueve sobre un **grafo de nodos (Waypoints / Grid)**.

### A. Movimiento y Pathfinding
* **Inicio:** El Barista comienza cada nivel parado en un nodo central (`HOME_NODE`) frente al mostrador.
* **Desplazamiento:** Al recibir una orden, calcula la ruta más corta usando **A*** o **BFS** rodeando los obstáculos estáticos (mesas y mostradores).
* **Velocidad:** Movimiento lineal constante entre nodo y nodo:
  `nueva_posicion = posicion_actual + direccion_normalizada * velocidad_movimiento * delta_time`
* **Orientación:** El sprite cambia de dirección (`izquierda`, `derecha`, `arriba`, `abajo`) según el vector de movimiento.

### B. Sistema de Cola de Acciones (Action Queueing)
* El jugador puede hacer clic en **múltiples objetivos consecutivos** antes de que el Barista llegue al primero.
* Cada clic añade una tarea a una lista FIFO (`ActionQueue`).
* El Barista siempre se dirige al objetivo en el índice `0` de la cola.
* Al entrar en el radio de interacción (`distance <= 0.2 tiles`) del nodo objetivo:
  1. Se detiene por una fracción de segundo (`interaction_time`, ej. 0.3s, mejorable con upgrades).
  2. Ejecuta la animación y lógica correspondiente.
  3. Elimina el índice `0` de la cola y camina inmediatamente hacia el siguiente objetivo.
* **Visualización:** Cada nodo en la cola muestra un pequeño indicador numérico o ícono sobre el objeto/mesa para que el jugador sepa qué acciones están pendientes.

### C. Inventario / Capacidad de Carga (2 Manos)
El Barista posee exactamente **2 slots de inventario**: `slot_izquierdo` y `slot_derecho`.
* **Estados de cada slot:** `VACIO`, `TAZA_CON_CAFE(id_mesa)`, `TAZAS_SUCIAS(id_mesa)`.
* **Reglas de recogida:**
  * Solo puede recoger un café listo del mostrador si tiene al menos 1 slot `VACIO`.
  * Solo puede recoger platos/tazas sucias de una mesa si tiene al menos 1 slot `VACIO`.
  * Puede llevar 2 cafés a la vez, 2 pilas de tazas sucias a la vez, o 1 café y 1 pila de tazas sucias.
  * **No se puede sobrescribir un slot ocupado.** Si las dos manos están llenas, el clic en otra recogida se ignora o muestra un aviso visual de "Manos llenas".

---

## 3. FLUJO COMPLETO DEL CLIENTE (MÁQUINA DE ESTADOS FINITOS)
Cada grupo de clientes (1, 2 o 4 personas) es una entidad independiente que atraviesa obligatoriamente estos estados en orden:

### Estado 1: `SPAWNING` (Aparición)
* El primer grupo aparece exactamente `initial_spawn_delay` segundos después de iniciar el nivel (ej. `2.0s` en nivel 1).
* Los siguientes grupos aparecen cada `spawn_interval` segundos (valor configurable por nivel; ej. Nivel 1: `12s`, Nivel 10: `4s`).
* El grupo camina desde la puerta de entrada hasta la fila de espera (`WAITING_LINE`).

### Estado 2: `WAITING_IN_LINE` (En la cola)
* Los clientes esperan de pie frente al mostrador de recepción.
* **Paciencia:** Tienen un contador de corazones (de `0` a `5`, o `0.0` a `100.0`). Empiezan al `100%` y pierden `patience_decay_line` puntos por segundo.
* **Acción del jugador (Mecánica de Sentado):**
  1. El jugador hace **clic en el grupo de clientes** (se selecciona y se resalta con un contorno brillante).
  2. El jugador hace **clic en una mesa libre (`EMPTY`)** cuya capacidad sea mayor o igual al tamaño del grupo (`table.capacity >= group.size`).
  3. **Bonus de Color (Opcional / Recomendado):** Si la ropa del grupo coincide con el color de la mesa asignada, el grupo recupera `+20%` de paciencia instantánea y otorga un bono de puntos.
  4. Al asignar la mesa, el grupo camina hacia ella y cambia de estado. *(Nota: El Barista no necesita caminar hasta la cola para sentarlos; esto es acción directa del jugador para mantener el ritmo).*
* **Condición de fallo:** Si la paciencia llega a `0%` en la cola, el grupo se enoja, se va del local, no paga y el jugador pierde reputación/puntos.

### Estado 3: `READING_MENU` (Leyendo el menú)
* El grupo se sienta en la mesa.
* Permanece leyendo durante `menu_read_time` segundos (ej. `3.0s`).
* Durante este tiempo la paciencia **no baja**.
* Al finalizar el tiempo, un cliente levanta la mano con un ícono de globo de pedido (`!`).

### Estado 4: `READY_TO_ORDER` (Listos para ordenar)
* La paciencia vuelve a bajar a razón de `patience_decay_order` por segundo.
* **Acción del jugador:** El jugador hace **clic en la mesa**. Se añade la tarea `TAKE_ORDER(table_id)` a la cola del Barista.
* Cuando el Barista llega al nodo adyacente de la mesa:
  1. Toma el pedido (0.3s).
  2. Si hay una cadena activa de "Tomar órdenes" seguidas sin hacer otra acción, aumenta el multiplicador de combo (`x1`, `x2`, `x3`...).
  3. El pedido se envía automáticamente a la barra/máquina de café y se añade a la cola de preparación.
  4. El estado de la mesa cambia a `WAITING_FOR_COFFEE`.

### Estado 5: `WAITING_FOR_COFFEE` (Preparación y Espera)
* **Lógica de la Máquina de Café (Barra):**
  * La barra tiene `N` máquinas de café (empieza con 1 en Nivel 1).
  * Cuando entra una orden, la máquina se enciende y muestra una barra de progreso circular.
  * El tiempo de preparación es `brew_time` segundos (ej. `5.0s` al inicio, reducible con mejoras incrementales).
  * Al llegar al `100%`, suena un timbre y el café aparece en el **Mostrador de Entrega (`PICKUP_COUNTER`)** con el número/color de la mesa correspondiente.
* **Acción del jugador (Entrega):**
  1. El jugador hace **clic en el café listo** del mostrador -> Se añade `PICKUP_COFFEE(table_id)` a la cola del Barista.
  2. Al llegar al mostrador, el café pasa a uno de los slots vacíos de la mano del Barista.
  3. El jugador hace **clic en la mesa correspondiente** -> Se añade `SERVE_COFFEE(table_id)` a la cola del Barista.
  4. Al llegar a la mesa, si el Barista tiene el café correcto, lo entrega, el slot de la mano queda `VACIO` y la mesa pasa a `DRINKING`.
  * *Bonus de cadena:* Servir múltiples cafés seguidos sin intercalar otras acciones aumenta el combo de servicio.

### Estado 6: `DRINKING` (Consumiendo)
* Los clientes beben su café durante `consume_time` segundos (ej. `6.0s`).
* La paciencia **no baja** y se muestra una barra de progreso de consumo o animación de vapor/bebida.
* Al terminar, aparece el ícono de **monedas / cuenta** sobre la mesa.

### Estado 7: `WAITING_FOR_CHECK` (Esperando pagar)
* La paciencia baja a razón de `patience_decay_check` por segundo.
* **Acción del jugador:** Clic en la mesa -> Se añade `COLLECT_CHECK(table_id)` a la cola del Barista.
* Cuando el Barista llega a la mesa:
  1. Calcula el pago: `pago_total = base_price * (1 + patience_percent * 0.5) * combo_multiplier`.
  2. Suma el dinero al saldo global (`cash`) del jugador.
  3. Los clientes se levantan y caminan hacia la puerta de salida para desaparecer.
  4. La mesa **no queda libre todavía**: cambia inmediatamente al estado `DIRTY_TABLE`.

### Estado 8: `DIRTY_TABLE` (Mesa Sucia)
* En la mesa quedan tazas vacías. Nadie puede sentarse aquí hasta que se limpie.
* **Acción del jugador:** Clic en la mesa -> Se añade `CLEAN_TABLE(table_id)` a la cola del Barista.
* Cuando el Barista llega a la mesa (requiere 1 slot `VACIO` en la mano):
  1. Recoge las tazas sucias en su mano (`TAZAS_SUCIAS`).
  2. La mesa cambia inmediatamente a estado `EMPTY` (lista para recibir nuevos clientes).
* **Descarte:** El jugador debe hacer clic en el **Fregadero / Basurero (`TRASH_SINK`)** para que el Barista deposite las tazas sucias y libere su slot de mano.

---

## 4. SISTEMA DE COMBOS Y CADENAS (CHAIN BONUS)
Existen 4 tipos de acciones encadenables:
1. `TAKE_ORDER`
2. `SERVE_COFFEE`
3. `COLLECT_CHECK`
4. `CLEAN_TABLE`

* Si el jugador realiza dos o más acciones del **mismo tipo de forma consecutiva**, el contador `combo_count` sube (`+1`) y el multiplicador de dinero/puntos aumenta (`x1.2`, `x1.5`, `x2.0`...).
* Si realiza una acción de un tipo distinto, el contador se reinicia a `1`.
* **Conexión Cyber Coffee (Overclock):** Cada combo mayor a `x2` llena la barra de **Cafeína/Energía**. Al llegar al 100%, se activa el modo **Overclock** durante 10 segundos: el Barista camina un 50% más rápido y las máquinas preparan el café al doble de velocidad.

---

## 5. PROGRESIÓN INCREMENTAL: DE CAFETERÍA A CYBER COFFEE
Al final de cada nivel (o desde la tienda en tiempo real), el jugador invierte el dinero ganado (`cash`) en mejoras que modifican directamente las variables del sistema:

### Fase 1: Cafetería de Barrio (Manual)
* **Mejora de Zapatillas:** Aumenta `barista.velocidad_movimiento`.
* **Molinillo Rápido:** Reduce `brew_time` de las máquinas de café.
* **Mesas Cómodas:** Reduce `patience_decay` de todas las mesas.
* **Granos Premium:** Aumenta `base_price` de cada taza.

### Fase 2: Cafetería de Especialidad (Semi-Automatizada)
* **Estación de Espresso Extra:** Añade una 2da y 3ra máquina en la barra.
* **Bandeja de Servicio:** Permite al jugador entregar café más rápido (reduce `interaction_time`).
* **Sofás VIP:** Aumenta la propina máxima por paciencia alta.

### Fase 3: Cyber Coffee (Automatización y Endgame)
* **Barista Bot (Drone/Brazo):** Automatiza la acción de recoger tazas sucias (`CLEAN_TABLE`) o entregar cafés (`SERVE_COFFEE`) de forma autónoma sin usar la cola del jugador.
* **Tubos Neumáticos:** Elimina el tiempo de viaje del café desde la máquina hasta la mesa (entrega instantánea tras terminar `brew_time`).
* **Implantes de Cafeína:** Aumenta pasivamente el multiplicador de dinero por segundo y acelera `consume_time` de los clientes.
* **Clientes Cyber:** Nuevos arquetipos desbloqueados:
  * *Programador:* Toma 2 cafés seguidos antes de pedir la cuenta.
  * *Hacker:* Paciencia muy baja (`decay x2`), pero deja propinas altísimas (`base_price x3`).
  * *Ciborg:* No pierde paciencia en la cola, pero si su café tarda más de `4s` en salir de la máquina, abandona la mesa.

---

## 6. CONFIGURACIÓN POR NIVEL (PARÁMETROS DE BALANCE)
Cada nivel se define mediante un objeto de configuración (`LevelConfig`) con los siguientes campos obligatorios:
* `level_number`: Número del nivel (1, 2, 3...).
* `level_duration`: Duración del turno en segundos (ej. `90s`).
* `goal_cash`: Dinero mínimo requerido para aprobar el nivel.
* `initial_spawn_delay`: Segundos antes de que llegue el primer cliente.
* `spawn_interval`: Segundos entre cada nuevo grupo de clientes.
* `active_tables`: Lista de mesas disponibles y sus capacidades (`[2, 2, 4]`).
* `client_types_weights`: Probabilidad de aparición de cada tipo de cliente (Normal, Ejecutivo, Programador, Ciborg).