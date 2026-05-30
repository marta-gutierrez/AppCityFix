import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TechNav } from './tech-nav';

describe('TechNav', () => {
  let component: TechNav;
  let fixture: ComponentFixture<TechNav>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TechNav],
    }).compileComponents();

    fixture = TestBed.createComponent(TechNav);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
