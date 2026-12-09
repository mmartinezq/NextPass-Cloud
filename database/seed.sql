INSERT INTO categorias (nombre, descripcion)
VALUES
('Conferencia', 'Eventos de exposición y aprendizaje'),
('Taller', 'Actividades prácticas y participativas'),
('Charla', 'Presentaciones sobre temas específicos'),
('Tecnología', 'Eventos de innovación y tecnología'),
('Académico', 'Actividades educativas y universitarias'),
('Cultural', 'Actividades artísticas y culturales')
ON CONFLICT (nombre) DO NOTHING;