import DataHandler from './DataHandler'
import { fetchPost } from './fetch'

import io from 'socket.io-client'


export default class Network {

    constructor(game) {
        this.game = game

        this.events = new Phaser.Events.EventEmitter()

        this.handler = new DataHandler(this)
        this.client = null

        this.saveUsername = false
        this.savePassword = false
        this.token = null

        // Used to switch back to correct login scene on an error
        this.lastLoginScene = null

        this.worldName
    }

    connectLogin(saveUsername, savePassword, onConnect) {
        this.saveUsername = saveUsername
        this.savePassword = savePassword

        this.connect('Login', () => {
            onConnect()
        }, () => {
            this.disconnect()
        })
    }

    connectGame(world, username, key) {
        // Only create token if save password is checked and space is available
        let createToken = this.savePassword && Object.keys(this.savedPenguins).length <= 6
        let response = { username: username, key: key, createToken: createToken }

        // If a token exists for the user add the token selector to response,
        // so that the token can be deleted/refreshed by the server
        let token = this.getToken(username)

        if (token) {
            response.token = token.split(':')[0]
        }

        this.connect(world, () => {
            this.send('game_auth', response)
            this.worldName = world

        }, () => {
            this.onConnectionLost()
        })
    }

    connect(world, onConnect, onDisconnect) {
        this.disconnect()

        let config = this.game.crumbs.worlds[world]

        this.client = io.connect(config.host, { path: config.path })

        this.client.once('connect', onConnect)
        this.client.once('disconnect', onDisconnect)
        this.client.on('connect_error', () => this.onConnectionLost())
        this.client.on('message', (message) => this.onMessage(message))
    }

    disconnect() {
        if (this.client) {
            this.client.disconnect()
        }
    }

    send(action, args = {}) {
        if (!this.client) {
            return
        }

        if (localStorage.logging == 'true') {
            console.log('Message sending:', action, args)
        }

        this.client.emit('message', { action: action, args: args })
    }

    // Handlers

    onMessage(message) {
        this.handler.handle(message)
    }

    onConnectionLost() {
        this.disconnect()

        let prompt = this.game.scene.getScene('InterfaceController').prompt
        prompt.showError('Connection was lost.\nPlease click to learn more', 'Learn More', () => { })
    }

    // Saved penguins

    get isSavedPenguins() {
        if (localStorage.getItem('saved_penguins')) {
            return true
        } else {
            return false
        }
    }

    get savedPenguins() {
        let savedPenguins = localStorage.getItem('saved_penguins')

        if (!savedPenguins) {
            return {}
        }

        try {
            return JSON.parse(savedPenguins)
        } catch (error) {
            return {}
        }
    }

    getToken(username) {
        let save = this.savedPenguins[username.toLowerCase()]

        if (save && save.token) {
            return save.token
        } else {
            return null
        }
    }

    // Login

    setSaveCredentials(saveUsername, savePassword) {
        this.saveUsername = saveUsername
        this.savePassword = savePassword
    }

    sendLogin(username, password) {
        return fetchPost('/api/login', { username, password })
    }

    sendTokenLogin(username, token) {
        return fetchPost('/api/login/token', { username, token })
    }

    handleLogin(ok, json) {
        if (ok) {
            this.handleLoginSuccess(json)
        } else {
            this.handleLoginError(json?.error || 'There was an error')
        }
    }

    handleLoginSuccess(json) {
        this.game.scene.getScene('InterfaceController').hideLoading()
        this.game.scene.start('Servers', json)
    }

    handleLoginError(error) {
        this.game.scene.getScene('InterfaceController').hideLoading()

        const sceneName = this.lastLoginScene || 'Login'
        const scene = this.game.scene.getScene(sceneName)

        scene.events.once('create', () => this.showLoginError(error))

        this.game.scene.start(sceneName)
    }

    handleLoginConnectionError(error) {
        console.error(error)

        this.handleLoginError(
            'Having trouble connecting? Please try again, or contact support if the problem continues.'
        )
    }

    showLoginError(error) {
        const scene = this.game.scene.getScene(this.lastLoginScene || 'Login')
        const prompt = this.game.scene.getScene('InterfaceController').prompt

        scene.events.emit('hideinput')

        prompt.showError(error, 'Okay', () => {
            scene.events.emit('showinput')

            prompt.error.visible = false
        })
    }

}
