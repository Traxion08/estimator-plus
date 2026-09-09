import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn, JoinColumn } from 'typeorm';
import { Accessory } from '../accessory/accessory.entity';

@Entity('stock_records')
export class StockRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Accessory)
  @JoinColumn()
  accessory: Accessory;

  @Column({ type: 'int' })
  quantity: number;

  @Column({ type: 'varchar', length: 255 })
  supplier: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  reference: string;

  @Column({ type: 'text', nullable: true })
  notes: string;

  @CreateDateColumn()
  receivedAt: Date;
}
