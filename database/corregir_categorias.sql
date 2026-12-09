
UPDATE categorias
SET
    nombre = 'Tecnología',
    descripcion = 'Eventos de innovación y tecnología'
WHERE id_categoria = 4;

UPDATE categorias
SET
    nombre = 'Académico',
    descripcion = 'Actividades educativas y universitarias'
WHERE id_categoria = 5;

UPDATE categorias
SET descripcion = 'Eventos de exposición y aprendizaje'
WHERE id_categoria = 1;

UPDATE categorias
SET descripcion = 'Actividades prácticas y participativas'
WHERE id_categoria = 2;

UPDATE categorias
SET descripcion = 'Presentaciones sobre temas específicos'
WHERE id_categoria = 3;

UPDATE categorias
SET descripcion = 'Actividades artísticas y culturales'
WHERE id_categoria = 6;
