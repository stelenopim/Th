const col = name => ({ name, primaryKey: () => col(name), notNull: () => col(name), default: () => col(name) })
export const table = (name, columns) => ({ ...columns, deprecated: () => columns })
export const integer = col
export const text = col
