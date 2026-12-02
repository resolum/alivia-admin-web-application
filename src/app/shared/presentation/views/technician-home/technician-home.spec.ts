import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TechnicalOrdersApi } from '../../../../operations/infrastructure/technical-orders.api';
import { TechnicianHome } from './technician-home';

describe('TechnicianHome', () => {
  let component: TechnicianHome;
  let fixture: ComponentFixture<TechnicianHome>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TechnicianHome],
      providers: [provideRouter([]), { provide: TechnicalOrdersApi, useValue: { listMine: () => Promise.resolve([]) } }],
    }).compileComponents();

    fixture = TestBed.createComponent(TechnicianHome);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
