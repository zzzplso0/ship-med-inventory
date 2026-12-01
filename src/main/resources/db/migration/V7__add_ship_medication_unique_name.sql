CREATE UNIQUE INDEX uq_ship_name ON tb_ship (lower(name));
CREATE UNIQUE INDEX uq_medication_name_unit ON tb_medication (lower(name), lower(unit));
