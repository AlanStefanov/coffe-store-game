# Skill: diner-loop-fsm

Usar cuando se implemente el loop jugable tipo Diner Dash 2.

## Alcance
- Máquina de estados de clientes (entra, espera asiento, espera pedido, espera comida, come, paga, se va / se enoja).
- Cola, mesas, estaciones (café, tostado, barra), timers de paciencia y propinas.
- Encadenado de acciones (combos) y condiciones de win/fail por nivel.

## Reglas
- Lógica pura separada de render (testeable en unit tests).
- Estados explícitos y transiciones deterministas por tick/evento.
- Sin reescribir render ni ranking.
