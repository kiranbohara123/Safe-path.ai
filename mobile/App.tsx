import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Alert } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import axios from 'axios';

// Ensure you replace this with your machine's local IP address if running on a physical device.
// For Android emulator, 10.0.2.2 usually maps to the host's localhost.
const API_BASE_URL = 'http://10.0.2.2:5000/api/v1';

export default function App() {
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sosActive, setSosActive] = useState(false);

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrorMsg('Permission to access location was denied');
        return;
      }

      let currentLocation = await Location.getCurrentPositionAsync({});
      setLocation(currentLocation);

      // Simple mock background tracking interval
      const interval = setInterval(async () => {
        let loc = await Location.getCurrentPositionAsync({});
        setLocation(loc);
      }, 10000);

      return () => clearInterval(interval);
    })();
  }, []);

  const handleSOS = async () => {
    setSosActive(true);
    try {
      // Hit the backend SOS endpoint
      const response = await axios.post(`${API_BASE_URL}/sos`, {
        userId: 'user123',
        location: {
          latitude: location?.coords.latitude || 0,
          longitude: location?.coords.longitude || 0,
        },
      });
      console.log('SOS Response:', response.data);
      Alert.alert('SOS Triggered', 'Emergency alerts have been sent to your guardians.');
    } catch (error) {
      console.error('Failed to send SOS:', error);
      Alert.alert('Warning', 'SOS request failed. Ensure backend is running.');
    } finally {
      setTimeout(() => setSosActive(false), 3000);
    }
  };

  return (
    <View style={styles.container}>
      {location ? (
        <MapView
          style={styles.map}
          initialRegion={{
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            latitudeDelta: 0.0922,
            longitudeDelta: 0.0421,
          }}
          showsUserLocation={true}
        >
          <Marker
            coordinate={{
              latitude: location.coords.latitude,
              longitude: location.coords.longitude,
            }}
            title="You are here"
          />
        </MapView>
      ) : (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>{errorMsg || 'Locating...'}</Text>
        </View>
      )}

      {/* SOS Button Overlay */}
      <View style={styles.overlay}>
        <TouchableOpacity
          style={[styles.sosButton, sosActive && styles.sosButtonActive]}
          onPress={handleSOS}
        >
          <Text style={styles.sosText}>{sosActive ? 'ALERTING' : 'SOS'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#f8fafc',
    fontSize: 18,
  },
  overlay: {
    position: 'absolute',
    bottom: 40,
    width: '100%',
    alignItems: 'center',
  },
  sosButton: {
    backgroundColor: '#ef4444',
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#ef4444',
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  sosButtonActive: {
    backgroundColor: '#991b1b',
  },
  sosText: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
});
