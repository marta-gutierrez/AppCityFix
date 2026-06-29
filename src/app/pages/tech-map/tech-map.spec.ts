import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TechMap } from './tech-map';

describe('TechMap', () => {
  let component: TechMap;
  let fixture: ComponentFixture<TechMap>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TechMap],
    }).compileComponents();

    fixture = TestBed.createComponent(TechMap);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
