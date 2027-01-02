// Example actions for replaying the authored missions through both engines.
// A route has many solutions. Hopper tests enumerate them independently.
export const weights = [
  [2], [3, 4], [5], [7], [-2], [3], [-4], [-2], [-5], ['open', 5], ['open', 3, 3], [10, 3]
]
export const multipliers = [[-2], [-1, -1], [3], [2, .5], [-2, 2], [.5, -1], [0], [-2, 3]]
export const transforms = [
  [['unpack', 1], ['swap', 1, 2]], [['flip', 1]], [['pack', 1, 2], ['flip', 1]],
  [['unpack', 1], ['cancel', 1, 2]], [['split', 1]], [['unpack', 1], ['combine', 1, 2]],
  [['unpack', 1], ['swap', 1, 2]], [['unpack', 1], ['swap', 1, 2]]
]
export const counterActions = [
  ['all'], [3, 1, 1, -3, -1, -1], [1, -1], ['flip'], [3], [-3, -1, 'all'], [1, -1], [3, 1, 1]
]
export const machines = [
  [20, 8, 3], [20, 8, 3], [17, 4, 2], [15, 'x', 'x'], [50, 18, 7], [8, 1, 5], [7, 'x', 'x']
]
export const experiments = [
  [10, 3, 1], [6, -1], [3, 0], [7, 2, 5], [8, 4, 1], [3, 4, 6, 2], [8, 3, -4], [8, 3, 1]
]
