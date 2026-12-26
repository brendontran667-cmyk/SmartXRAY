# Writes the trained network as a TensorFlow.js graph with 16-bit weights.
#   python face/export.py IN.keras OUT_FOLDER
# Then copy model.json to docs/movenet/face.json and the weights to docs/movenet/face.bin
# (the path in face.json must read face.bin). The stubs replace packages the converter imports but does not need.
import os,sys,types;os.environ['TF_CPP_MIN_LOG_LEVEL']='3';os.environ['CUDA_VISIBLE_DEVICES']=''
from unittest.mock import MagicMock
class Stub(MagicMock):
    __path__=[];__spec__=None
for n in['tensorflow_decision_forests','jax','jax.experimental','jax.experimental.jax2tf','flax','tensorflow_hub','tf_keras','tf_keras.src','tf_keras.src.saving','tf_keras.src.saving.legacy','tf_keras.src.saving.legacy.model_config','pkg_resources']:
    try:__import__(n)
    except Exception:sys.modules[n]=Stub()
import tensorflow as tf
from tensorflowjs.converters import tf_saved_model_conversion_v2 as c
m=tf.keras.models.load_model(sys.argv[1],compile=False)
m.trainable=False
class M(tf.Module):
    @tf.function(input_signature=[tf.TensorSpec([1,112,112,3],tf.float32)])
    def f(self,x):return m(x,training=False)
o=M();o.m=m;tf.saved_model.save(o,'data/saved',signatures=o.f)
c.convert_tf_saved_model('data/saved',sys.argv[2],quantization_dtype_map={'float16':'*'},weight_shard_size_bytes=1<<26)
