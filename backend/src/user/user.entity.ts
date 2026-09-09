import { Entity, PrimaryColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('users')
export class User {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 255 })
  passwordHash: string;

  @Column({ type: 'enum', enum: ['super_admin', 'admin', 'user'], default: 'user' })
  role: 'super_admin' | 'admin' | 'user';

  @Column({ type: 'uuid', nullable: true })
  branchId: string;

  @Column({ type: 'boolean', default: true })
  active: boolean;

  @Column({ type: 'boolean', default: false })
  canViewEnquiries: boolean;

  @Column({ type: 'boolean', default: false })
  canViewReports: boolean;

  @Column({ type: 'boolean', default: false })
  canViewUsers: boolean;

  @Column({ type: 'boolean', default: false })
  canManageAccessoryPrices: boolean;

  @Column({ type: 'boolean', default: false })
  canManageStock: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
