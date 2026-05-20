import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule, Location } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { NgZone } from '@angular/core';
import { ChangeDetectorRef } from '@angular/core';
import { AiService } from '../../services/ai.service';
import { IncidentService } from '../../services/incident.service';

@Component({
  selector: 'app-new-incident',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './new-incident.html',
  styleUrls: ['./new-incident.css']
})
export class NewIncidentComponent {

  form: any;
  imagePreview: string | null = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private location: Location,
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef,
    private ai: AiService,
    private incidentService: IncidentService
  ) {
    this.form = this.fb.group({
      title: ['', [Validators.required, Validators.maxLength(50)]],
      description: ['', [Validators.maxLength(300)]],
      category: ['', [Validators.required]],
      image: [null, [Validators.required]]
    });
  }

async onFileSelected(event: any) {
  const file = event.target.files[0];
  if (!file) return;

  this.form.patchValue({ image: file });

  const reader = new FileReader();

  reader.onload = () => {
    const base64 = reader.result as string;
    this.imagePreview = base64;

    const img = new Image();
    img.src = base64;

    img.onload = async () => {
      const predictions = await this.ai.classify(img);
      console.log(predictions);

      this.autoAssignCategory(predictions);
    };
  };

  reader.readAsDataURL(file);
}

//TODO revisar problemas de consumo de memoria alto, mirar https://github.com/tensorflow/tfjs-node
autoAssignCategory(predictions: any[]) {
  const labels = predictions.map(p => p.className.toLowerCase());

  if (labels.some(l => l.includes('streetlight') || l.includes('lamp') || l.includes('pole'))) {
    this.form.patchValue({ category: 'iluminacion' });
  }

  else if (labels.some(l => l.includes('road') || l.includes('pothole') || l.includes('car'))) {
    this.form.patchValue({ category: 'calzada' });
  }

  else if (labels.some(l => l.includes('sign'))) {
    this.form.patchValue({ category: 'senalizacion' });
  }

  else if (labels.some(l => l.includes('tree') || l.includes('rapeseed'))) {
    this.form.patchValue({ category: 'zonas_verdes' });
  }

  else if (labels.some(l => l.includes('bench') || l.includes('park bench'))) {
    this.form.patchValue({ category: 'mobiliario' });
  }

  else if (labels.some(l => l.includes('traffic light'))) {
    this.form.patchValue({ category: 'semaforos' });
  }
// Se hacen ajustes en los tipos de etiqueta para cada clasificación en base a objetos que la IA de TensorFlow típicamente confunde con otros (ej. árbol -> rapeseed)
}

goBack() {
    this.location.back();
}

async submit() {
  if (this.form.invalid) {
    this.form.markAllAsTouched();
    return;
  }

  try {
    // Se obtiene ubicación en este momento para situar el marcador en el mapa
    const position = await this.getCurrentLocation();
    
    const latitude = position.coords.latitude;
    const longitude = position.coords.longitude;

    // La ubicación se establece por separado ya que no forma parte del formulario
    const incidentData = {
      ...this.form.value,
      latitude,
      longitude
    };

    console.log('Enviando incidencia con coordenadas:', incidentData);

    await this.incidentService.createIncident(incidentData);

    alert('Incidencia creada correctamente');
    this.router.navigate(['/history']);

  } catch (error) {
    console.error('Error al crear incidencia:', error);
    alert('Error: Asegúrate de que los permisos de ubicación estén activados.');
  }
}

private getCurrentLocation():
Promise<GeolocationPosition> {

  return new Promise(
    (resolve, reject) => {

      navigator.geolocation.getCurrentPosition(
        resolve,
        reject,
        {
          enableHighAccuracy: true
        }
      );
    }
  );
}

get formValid(): boolean {
  return this.form.valid && this.form.get('image')?.value !== null;
}
}