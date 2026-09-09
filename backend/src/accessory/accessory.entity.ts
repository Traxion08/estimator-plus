import { Entity, PrimaryGeneratedColumn, Column, ManyToMany, JoinTable } from 'typeorm';
import { Vehicle } from '../vehicle/vehicle.entity';

@Entity('accessories')
export class Accessory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 50, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 100 })
  category: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  installCost: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 18 })
  gstPercent: number;

  @ManyToMany(() => Vehicle)
  @JoinTable()
  compatibleVehicles: Vehicle[];

  @Column({ type: 'boolean', default: true })
  active: boolean;
}
