import './styles.css'
import treeImage from './assets/tree.svg'
import { createApiClient } from './api/client'
import { AppController } from './ui/controller'

const heroImage = document.getElementById('hero-image')
if (!(heroImage instanceof HTMLImageElement)) throw new Error('Не найдено изображение')
heroImage.src = treeImage

const app = new AppController(createApiClient())
void app.start()
