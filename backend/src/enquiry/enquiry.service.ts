import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Enquiry } from './enquiry.entity';
import { User } from '../user/user.entity';
import { CreateEnquiryDto, UpdateEnquiryDto } from './enquiry.dto';

@Injectable()
export class EnquiryService {
  constructor(
    @InjectRepository(Enquiry)
    private readonly enquiryRepository: Repository<Enquiry>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async create(createEnquiryDto: CreateEnquiryDto, userId: string): Promise<Enquiry> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    const enquiry = this.enquiryRepository.create({
      ...createEnquiryDto,
      createdBy: user,
    });
    return this.enquiryRepository.save(enquiry);
  }

  async findAll(): Promise<Enquiry[]> {
    return this.enquiryRepository.find({
      relations: ['createdBy'],
      order: { createdAt: 'DESC' },
    });
  }

  async findById(id: string): Promise<Enquiry> {
    return this.enquiryRepository.findOne({
      where: { id },
      relations: ['createdBy'],
    });
  }

  async update(id: string, updateEnquiryDto: UpdateEnquiryDto): Promise<Enquiry> {
    await this.enquiryRepository.update(id, updateEnquiryDto);
    return this.findById(id);
  }

  async findByStatus(status: string): Promise<Enquiry[]> {
    return this.enquiryRepository.find({
      where: { status: status as any },
      relations: ['createdBy'],
    });
  }
}
