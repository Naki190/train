import contextlib
import sys

@contextlib.contextmanager
def suppress_output():
    # with open('/dev/null', 'w') as devnull:
    #     old_stdout = sys.stdout
    #     sys.stdout = devnull
    #     try:
    #         yield
    #     finally:
    #         sys.stdout = old_stdout
    # pass
    with open('NUL', 'w') as devnull:
        old_stdout = sys.stdout
        sys.stdout = devnull
        try:
            yield
        finally:
            sys.stdout = old_stdout