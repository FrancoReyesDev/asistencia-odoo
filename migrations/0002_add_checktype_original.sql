-- Hasta el 2026-12-04 entrada y salida se decidian por el orden de las marcas y nadie apretaba el boton
-- de salida. Al pasar a usar el boton se reescribio checktype en esas marcas para que cada dia se rearme
-- igual que antes; aca queda el tipo que habia mandado el reloj (NULL en las marcas que no se tocaron).
ALTER TABLE marks ADD COLUMN checktype_original INTEGER;
